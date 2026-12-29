const StoreOrder = require('../models/StoreOrder');
const { enqueueEmail } = require('./emailQueueService');
const { buildOrderStatusEmailTemplate, buildPaymentReceiptEmailTemplate } = require('./emailTemplateService');
const { getStripe } = require('./stripeService');
const { reserveOrderStock, releaseOrderStock, issueOrderStock } = require('./storeOrderStockService');

const { ORDER_STATUSES } = StoreOrder;

// Allowed admin transitions. Customers can only cancel (see CUSTOMER_CANCELLABLE).
const ORDER_TRANSITIONS = {
  PENDING_PAYMENT: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PROCESSING', 'SHIPPED', 'CANCELLED'],
  PROCESSING: ['SHIPPED', 'CANCELLED'],
  SHIPPED: ['OUT_FOR_DELIVERY', 'DELIVERED'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

const CUSTOMER_CANCELLABLE = ['PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING'];
// Statuses that mean stock should be held for the order.
const COMMITTED_STATUSES = ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'];

class OrderActionError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function storefrontUrl() {
  return String(process.env.STOREFRONT_URL || '').trim().replace(/\/+$/, '');
}

function orderUrlFor(order) {
  const base = storefrontUrl();
  if (!base) return '';
  return `${base}/store/orders/${encodeURIComponent(order.orderNumber)}?email=${encodeURIComponent(order.email)}`;
}

function publicOrder(order) {
  return {
    orderNumber: order.orderNumber,
    email: order.email,
    orderStatus: order.orderStatus,
    paymentStatus: order.paymentStatus,
    paymentMethod: order.payment?.provider || 'STRIPE',
    paymentMethodType: order.payment?.paymentMethodType || null,
    currency: order.currency,
    items: (order.items || []).map((item) => ({
      productId: item.product ? String(item.product) : item.productKey || null,
      variantId: item.variant ? String(item.variant) : null,
      slug: item.slug || '',
      name: item.name,
      variantLabel: item.variantLabel,
      image: item.image,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
    })),
    subtotal: order.subtotal,
    discount: order.discount,
    promoCode: order.promoCode || null,
    shipping: order.shipping,
    tax: order.tax,
    paymentFee: order.paymentFee || 0,
    grandTotal: order.grandTotal,
    shippingAddress: order.shippingAddress,
    paymentError: order.payment?.lastError || null,
    paidAt: order.payment?.paidAt || null,
    statusHistory: (order.statusHistory || []).map((entry) => ({
      status: entry.status,
      note: entry.actor === 'admin' || entry.actor === 'customer' ? entry.note : '',
      at: entry.at,
    })),
    fulfillment: {
      carrier: order.fulfillment?.carrier || '',
      trackingNumber: order.fulfillment?.trackingNumber || '',
      shippedAt: order.fulfillment?.shippedAt || null,
      deliveredAt: order.fulfillment?.deliveredAt || null,
    },
    cancelledAt: order.cancelledAt || null,
    cancelReason: order.cancelReason || '',
    canCancel: CUSTOMER_CANCELLABLE.includes(order.orderStatus),
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

async function notifyOrderStatus(order) {
  if (!order?.email) return;
  try {
    const content = order.paymentStatus === 'PAID' && order.orderStatus === 'CONFIRMED'
      ? buildPaymentReceiptEmailTemplate({ order })
      : buildOrderStatusEmailTemplate({ order, orderUrl: orderUrlFor(order) });
    await enqueueEmail({ to: order.email, ...content });
  } catch (error) {
    console.error(`Order email for ${order.orderNumber} failed:`, error.message);
  }
}

// Records a status change on the (unsaved) order document. Caller saves.
function recordStatus(order, status, { note = '', actor = 'system' } = {}) {
  if (!ORDER_STATUSES.includes(status)) throw new OrderActionError('Unknown order status');
  const changed = order.orderStatus !== status;
  order.orderStatus = status;
  if (!Array.isArray(order.statusHistory)) order.statusHistory = [];
  const last = order.statusHistory[order.statusHistory.length - 1];
  if (changed || !last || last.status !== status) {
    order.statusHistory.push({ status, note: String(note || '').slice(0, 500), actor, at: new Date() });
  }

  const now = new Date();
  if (status === 'SHIPPED' && !order.fulfillment?.shippedAt) order.set('fulfillment.shippedAt', now);
  if (status === 'DELIVERED') {
    if (!order.fulfillment?.shippedAt) order.set('fulfillment.shippedAt', now);
    order.set('fulfillment.deliveredAt', now);
  }
  if (status === 'CANCELLED' && !order.cancelledAt) order.cancelledAt = now;
  return changed;
}

// Refunds a captured Stripe payment. Returns true when a refund was issued.
async function refundIfPaid(order) {
  if (order.paymentStatus !== 'PAID' || order.payment?.provider !== 'STRIPE' || !order.payment?.paymentIntentId) {
    return false;
  }
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new OrderActionError('Card refunds need STRIPE_SECRET_KEY on the server', 503);
  }
  await getStripe().refunds.create(
    { payment_intent: order.payment.paymentIntentId, reason: 'requested_by_customer' },
    { idempotencyKey: `refund-${order.orderNumber}` },
  );
  order.paymentStatus = 'REFUNDED';
  return true;
}

async function cancelOrder(order, { actor, reason = '' }) {
  if (order.orderStatus === 'CANCELLED') return order;
  const cancellable = actor === 'customer'
    ? CUSTOMER_CANCELLABLE.includes(order.orderStatus)
    : (ORDER_TRANSITIONS[order.orderStatus] || []).includes('CANCELLED');
  if (!cancellable) {
    throw new OrderActionError(`Orders that are ${order.orderStatus.toLowerCase().replace(/_/g, ' ')} can no longer be cancelled`, 409);
  }

  // Retire an unpaid card session so it can't be charged after cancelling.
  if (order.payment?.provider === 'STRIPE' && order.paymentStatus !== 'PAID'
    && order.payment?.paymentIntentId && process.env.STRIPE_SECRET_KEY) {
    try {
      await getStripe().paymentIntents.cancel(order.payment.paymentIntentId);
    } catch (error) {
      console.warn(`Could not cancel PaymentIntent for ${order.orderNumber}:`, error.message);
    }
  }

  await refundIfPaid(order);
  if (order.paymentStatus !== 'REFUNDED') order.paymentStatus = 'CANCELLED';
  order.cancelReason = String(reason || '').slice(0, 500);
  recordStatus(order, 'CANCELLED', { note: reason, actor });
  await order.save();
  await releaseOrderStock(order);
  await notifyOrderStatus(order);
  return order;
}

// Admin-driven status change, including fulfilment details and stock movements.
async function advanceOrder(order, { status, note = '', carrier, trackingNumber, performedBy }) {
  if (status === 'CANCELLED') return cancelOrder(order, { actor: 'admin', reason: note });

  if (status !== order.orderStatus) {
    const allowed = ORDER_TRANSITIONS[order.orderStatus] || [];
    if (!allowed.includes(status)) {
      throw new OrderActionError(`Cannot move an order from ${order.orderStatus} to ${status}`, 409);
    }
  }

  if (carrier !== undefined) order.set('fulfillment.carrier', String(carrier || '').trim().slice(0, 80));
  if (trackingNumber !== undefined) order.set('fulfillment.trackingNumber', String(trackingNumber || '').trim().slice(0, 120));

  const changed = recordStatus(order, status, { note, actor: 'admin' });

  // Cash is collected by the courier on delivery.
  if (status === 'DELIVERED' && order.payment?.provider === 'COD' && order.paymentStatus !== 'PAID') {
    order.paymentStatus = 'PAID';
    order.set('payment.paidAt', new Date());
  }

  await order.save();

  if (COMMITTED_STATUSES.includes(status)) await reserveOrderStock(order);
  if (['SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(status)) await issueOrderStock(order, performedBy);

  if (changed) await notifyOrderStatus(order);
  return order;
}

module.exports = {
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  CUSTOMER_CANCELLABLE,
  OrderActionError,
  publicOrder,
  recordStatus,
  notifyOrderStatus,
  cancelOrder,
  advanceOrder,
  reserveOrderStock,
};
