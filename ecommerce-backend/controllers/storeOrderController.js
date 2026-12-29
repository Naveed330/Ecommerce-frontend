const StoreOrder = require('../models/StoreOrder');
const { OrderActionError, publicOrder, cancelOrder } = require('../services/storeOrderService');
const { StripeNotConfiguredError } = require('../services/stripeService');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sendError(res, error, fallback) {
  if (error instanceof OrderActionError || error instanceof StripeNotConfiguredError) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  if (error?.type && String(error.type).startsWith('Stripe')) {
    console.error('Stripe error:', error.message);
    return res.status(502).json({ message: error.message || 'Payment provider error' });
  }
  console.error(fallback, error);
  return res.status(500).json({ message: fallback });
}

// Orders placed while signed in, plus guest orders with the account's verified email address.
function ownershipFilter(customer) {
  return customer.emailVerified
    ? { $or: [{ customer: customer._id }, { customer: null, email: customer.email }] }
    : { customer: customer._id };
}

const ORDER_TABS = {
  open: ['PENDING_PAYMENT', 'CONFIRMED', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY'],
  delivered: ['DELIVERED'],
  cancelled: ['CANCELLED'],
};

async function listMyOrders(req, res) {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    const page = Math.max(Math.floor(Number(req.query.page) || 1), 1);
    const filter = { ...ownershipFilter(req.customer) };
    const tab = String(req.query.status || '').toLowerCase();
    if (ORDER_TABS[tab]) filter.orderStatus = { $in: ORDER_TABS[tab] };

    // Abandoned card sessions are noise in the order history.
    filter.$nor = [{ orderStatus: 'CANCELLED', 'payment.provider': 'STRIPE', paymentStatus: { $in: ['PENDING', 'CANCELLED'] } }];

    const [orders, total] = await Promise.all([
      StoreOrder.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
      StoreOrder.countDocuments(filter),
    ]);

    return res.json({
      orders: orders.map(publicOrder),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    return sendError(res, error, 'Unable to load your orders');
  }
}

async function findMyOrder(req) {
  return StoreOrder.findOne({ orderNumber: String(req.params.orderNumber), ...ownershipFilter(req.customer) });
}

async function getMyOrder(req, res) {
  try {
    const order = await findMyOrder(req);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    return res.json({ order: publicOrder(order) });
  } catch (error) {
    return sendError(res, error, 'Unable to load the order');
  }
}

async function cancelMyOrder(req, res) {
  try {
    const order = await findMyOrder(req);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    await cancelOrder(order, { actor: 'customer', reason: String(req.body?.reason || 'Cancelled by customer').slice(0, 500) });
    return res.json({ message: 'Your order has been cancelled', order: publicOrder(order) });
  } catch (error) {
    return sendError(res, error, 'Unable to cancel the order');
  }
}

// Guest tracking: the order number plus the checkout email unlock a read-only view.
async function trackOrder(req, res) {
  try {
    const orderNumber = String(req.body?.orderNumber || '').trim().toUpperCase();
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!orderNumber || !EMAIL_PATTERN.test(email)) {
      return res.status(400).json({ message: 'Enter your order number and the email used at checkout' });
    }

    const order = await StoreOrder.findOne({ orderNumber, email });
    if (!order) return res.status(404).json({ message: 'We could not find an order with those details' });
    return res.json({ order: publicOrder(order) });
  } catch (error) {
    return sendError(res, error, 'Unable to track the order');
  }
}

module.exports = {
  listMyOrders,
  getMyOrder,
  cancelMyOrder,
  trackOrder,
};
