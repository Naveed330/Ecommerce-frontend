const crypto = require('crypto');

const StoreOrder = require('../models/StoreOrder');
const { CheckoutError, priceCart } = require('../services/storeCheckoutService');
const {
  publicOrder,
  recordStatus,
  notifyOrderStatus,
  reserveOrderStock,
} = require('../services/storeOrderService');
const {
  StripeNotConfiguredError,
  getStripe,
  getPublishableKey,
  getStoreCurrency,
  stripePaymentsReady,
  toMinorUnits,
} = require('../services/stripeService');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// Cash-on-delivery orders are recorded now and collected by the courier.
const OFFLINE_METHODS = [];

function sendError(res, error, fallback) {
  if (error instanceof CheckoutError || error instanceof StripeNotConfiguredError) {
    return res.status(error.statusCode).json({ message: error.message, ...(error.details || {}) });
  }
  if (error?.type && String(error.type).startsWith('Stripe')) {
    console.error('Stripe error:', error.message);
    return res.status(502).json({ message: error.message || 'Payment provider error' });
  }
  console.error(fallback, error);
  return res.status(500).json({ message: fallback });
}

const generateOrderNumber = () =>
  `OW-${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

function tokensMatch(expected, provided) {
  const a = Buffer.from(String(expected || ''));
  const b = Buffer.from(String(provided || ''));
  return a.length > 0 && a.length === b.length && crypto.timingSafeEqual(a, b);
}

function publicQuote(quote, currency) {
  return {
    currency,
    paymentMethod: quote.paymentMethod,
    promo: quote.promo,
    taxDetails: quote.taxDetails,
    totals: quote.totals,
    // Every requested line, in request order, flagged with availability and payment-method eligibility.
    items: quote.items.map((item) => ({
      productId: item.productKey,
      variantId: item.variant ? String(item.variant) : null,
      slug: item.slug || '',
      name: item.name,
      variantLabel: item.variantLabel,
      image: item.image,
      unitPrice: item.unitPrice,
      quantity: item.quantity,
      lineTotal: item.lineTotal,
      freeDelivery: item.freeDelivery === true,
      available: item.available,
      reason: item.reason,
      paymentMethods: item.paymentMethods,
      included: item.included,
    })),
  };
}

const METHOD_NAMES = { STRIPE: 'card', TABBY: 'Tabby', TAMARA: 'Tamara', PAYPAL: 'PayPal', COD: 'cash on delivery' };

function ensurePayable(quote, method) {
  if (quote.items.some((item) => !item.available)) {
    throw new CheckoutError('Some items are unavailable or exceed the available stock. Please update your bag before ordering.', 422);
  }
  if (!quote.lines.length) {
    throw new CheckoutError(`None of the items in your bag can be paid with ${METHOD_NAMES[method] || method}`, 422);
  }
}

function orderFieldsFrom(quote) {
  return {
    items: quote.lines,
    subtotal: quote.totals.subtotal,
    discount: quote.totals.discount,
    promoCode: quote.promo.status === 'applied' ? quote.promo.code : null,
    shipping: quote.totals.shipping,
    tax: quote.totals.tax,
    paymentFee: quote.totals.paymentFee,
    grandTotal: quote.totals.grandTotal,
  };
}

function validateContact(body) {
  const email = String(body.email || '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) throw new CheckoutError('A valid email address is required');

  const address = body.shippingAddress || {};
  const shippingAddress = {
    fullName: String(address.fullName || '').trim(),
    phone: String(address.phone || '').trim(),
    street: String(address.street || '').trim(),
    country: String(address.country || '').trim(),
    city: String(address.city || '').trim(),
    area: String(address.area || '').trim(),
    notes: String(address.notes || '').trim(),
  };
  if (!shippingAddress.fullName || !shippingAddress.phone || !shippingAddress.street) {
    throw new CheckoutError('Shipping name, phone and street address are required');
  }
  if (!shippingAddress.country || !shippingAddress.city) {
    throw new CheckoutError('Shipping country and city are required');
  }
  return { email, shippingAddress };
}

// Mirrors a PaymentIntent onto the order. Safe to call repeatedly (webhook + client polling).
async function applyPaymentIntent(order, intent) {
  if (order.payment?.provider !== 'STRIPE' || order.payment.paymentIntentId !== intent.id) return order;
  const expectedAmount = toMinorUnits(order.grandTotal);
  const amountMatches = intent.amount === expectedAmount
    && String(intent.currency).toUpperCase() === order.currency
    && (intent.status !== 'succeeded' || intent.amount_received === expectedAmount);
  if (!amountMatches) {
    console.error(`Stripe amount or currency mismatch for order ${order.orderNumber}`);
    return order;
  }

  const match = { _id: order._id, 'payment.provider': 'STRIPE', 'payment.paymentIntentId': intent.id,
    orderStatus: 'PENDING_PAYMENT', paymentStatus: { $nin: ['PAID', 'CANCELLED', 'REFUNDED'] } };
  const paymentFields = { 'payment.status': intent.status, 'payment.amount': intent.amount,
    'payment.paymentMethodType': intent.payment_method_types?.[0] || null };
  if (intent.status === 'succeeded') {
    // Only one webhook or polling request may confirm and fulfill this order.
    const paid = await StoreOrder.findOneAndUpdate(match, {
      $set: { ...paymentFields, paymentStatus: 'PAID', orderStatus: 'CONFIRMED',
        'payment.paidAt': new Date(), 'payment.lastError': null },
      $push: { statusHistory: { status: 'CONFIRMED', note: 'Card payment received', actor: 'system', at: new Date() } },
    }, { returnDocument: 'after' });
    if (paid) {
      await notifyOrderStatus(paid);
      await reserveOrderStock(paid);
    } else {
      const confirmed = await StoreOrder.findOne({ _id: order._id, paymentStatus: 'PAID', 'payment.paymentIntentId': intent.id });
      if (confirmed?.stockStatus === 'NONE') await reserveOrderStock(confirmed);
    }
  } else {
    const fields = intent.status === 'processing' ? { paymentStatus: 'PROCESSING' }
      : intent.status === 'canceled' ? { paymentStatus: 'CANCELLED', orderStatus: 'CANCELLED', cancelledAt: new Date() }
      : intent.last_payment_error ? { paymentStatus: 'FAILED', 'payment.lastError': 'Card payment failed' } : {};
    const history = intent.status === 'canceled'
      ? { $push: { statusHistory: { status: 'CANCELLED', note: 'Card payment was cancelled', actor: 'system', at: new Date() } } } : {};
    await StoreOrder.updateOne(match, { $set: { ...paymentFields, ...fields }, ...history });
  }
  return await StoreOrder.findById(order._id) || order;
}

async function getCheckoutConfig(_req, res) {
  const publishableKey = getPublishableKey();
  return res.json({
    provider: 'stripe',
    enabled: stripePaymentsReady(),
    publishableKey,
    currency: getStoreCurrency(),
  });
}

async function quoteCheckout(req, res) {
  try {
    const quote = await priceCart(req.body?.items, req.body?.promoCode, req.body?.paymentMethod || null);
    return res.json(publicQuote(quote, getStoreCurrency()));
  } catch (error) {
    return sendError(res, error, 'Unable to price your bag');
  }
}

// Prepare and price the order on the server before requesting a Stripe payment.
async function prepareCardOrder(req, res) {
  try {
    res.set('Cache-Control', 'no-store');
    const body = req.body || {};
    if (!stripePaymentsReady()) throw new StripeNotConfiguredError('Set matching STRIPE_SECRET_KEY and STRIPE_PUBLISHABLE_KEY on the backend. Live mode also requires STRIPE_WEBHOOK_SECRET. Restart the backend after updating them.');
    const stripe = getStripe();

    const { email, shippingAddress } = validateContact(body);
    const quote = await priceCart(body.items, body.promoCode, 'STRIPE');
    ensurePayable(quote, 'STRIPE');
    const currency = getStoreCurrency();
    const amount = toMinorUnits(quote.totals.grandTotal);
    if (amount < 200) throw new CheckoutError('Order total is below the minimum card payment amount');

    const orderFields = {
      email,
      shippingAddress,
      currency,
      ...orderFieldsFrom(quote),
    };
    if (req.customer) orderFields.customer = req.customer._id;

    // Retire the previous payment before replacing an edited order.
    if (body.orderNumber && body.accessToken) {
      const existing = await StoreOrder.findOne({ orderNumber: String(body.orderNumber) }).select('+accessToken');
      if (!existing || !tokensMatch(existing.accessToken, body.accessToken)) throw new CheckoutError('Order not found', 404);
      if (existing.orderStatus !== 'PENDING_PAYMENT') throw new CheckoutError('This order can no longer be edited', 409);
      if (existing.payment?.paymentIntentId) await stripe.paymentIntents.cancel(existing.payment.paymentIntentId);
      existing.paymentStatus = 'CANCELLED';
      recordStatus(existing, 'CANCELLED', { note: 'Replaced by updated checkout' });
      await existing.save();
    }

    const order = new StoreOrder({ ...orderFields, orderNumber: generateOrderNumber(),
      accessToken: crypto.randomBytes(24).toString('hex'), payment: { provider: 'STRIPE', amount } });
    recordStatus(order, 'PENDING_PAYMENT', { note: 'Awaiting card payment' });
    await order.save();

    return res.status(201).json({
      ...publicQuote(quote, currency),
      orderNumber: order.orderNumber,
      accessToken: order.accessToken,
    });
  } catch (error) {
    return sendError(res, error, 'Unable to prepare the order');
  }
}

// Amount and contact come from the saved order. An optional nickname is a local order label.
async function createPaymentIntent(req, res) {
  try {
    res.set('Cache-Control', 'no-store');
    if (!stripePaymentsReady()) throw new StripeNotConfiguredError('Configure matching Stripe keys on the backend and restart it.');
    const order = await StoreOrder.findOne({ orderNumber: String(req.body?.orderNumber || '') }).select('+accessToken');
    if (!order || !tokensMatch(order.accessToken, req.get('x-order-token'))) throw new CheckoutError('Order not found', 404);
    if (order.orderStatus !== 'PENDING_PAYMENT' || order.payment?.provider !== 'STRIPE') {
      throw new CheckoutError('This order cannot be paid', 409);
    }
    const stripe = getStripe();
    const amount = toMinorUnits(order.grandTotal);
    if (amount < 200) throw new CheckoutError('Order total is below the minimum card payment amount');
    const intent = order.payment.paymentIntentId
      ? await stripe.paymentIntents.retrieve(order.payment.paymentIntentId)
      : await stripe.paymentIntents.create({ amount, currency: order.currency.toLowerCase(),
        allowed_payment_method_types: ['card'], receipt_email: order.email, description: `Order ${order.orderNumber}`,
        metadata: { orderNumber: order.orderNumber, orderId: String(order._id) },
      }, { idempotencyKey: `store-order-${order._id}` });
    if (intent.amount !== amount || String(intent.currency).toUpperCase() !== order.currency
      || !['requires_payment_method', 'requires_confirmation', 'requires_action'].includes(intent.status)) {
      throw new CheckoutError('This payment is no longer available. Check the order status.', 409);
    }
    const nickname = typeof req.body?.nickname === 'string' ? req.body.nickname.trim().slice(0, 60) : undefined;
    const linked = await StoreOrder.updateOne({ _id: order._id, orderStatus: 'PENDING_PAYMENT',
      $or: [{ 'payment.paymentIntentId': null }, { 'payment.paymentIntentId': intent.id }] },
    { $set: { 'payment.paymentIntentId': intent.id, 'payment.status': intent.status, 'payment.amount': amount,
      ...(nickname !== undefined ? { 'payment.nickname': nickname } : {}) } });
    if (!linked.matchedCount) throw new CheckoutError('This order can no longer be paid', 409);
    return res.json({ clientSecret: intent.client_secret, publishableKey: getPublishableKey() });
  } catch (error) {
    return sendError(res, error, 'Unable to start the payment');
  }
}

// Cash on Delivery: record the order now and collect payment through the courier.
async function placeStoreOrder(req, res) {
  try {
    const body = req.body || {};
    const method = String(body.paymentMethod || '').trim().toUpperCase();
    if (!OFFLINE_METHODS.includes(method)) {
      throw new CheckoutError('Unsupported payment method');
    }

    const { email, shippingAddress } = validateContact(body);
    const quote = await priceCart(body.items, body.promoCode, method);
    ensurePayable(quote, method);
    const currency = getStoreCurrency();

    // The shopper may have opened a card payment first; retire it so it can't be charged later.
    if (body.orderNumber && body.accessToken) {
      const previous = await StoreOrder.findOne({ orderNumber: String(body.orderNumber) }).select('+accessToken');
      if (previous && tokensMatch(previous.accessToken, body.accessToken)
        && previous.orderStatus === 'PENDING_PAYMENT' && previous.paymentStatus !== 'PAID'
        && previous.payment?.provider === 'STRIPE') {
        if (previous.payment.paymentIntentId && process.env.STRIPE_SECRET_KEY) {
          try {
            await getStripe().paymentIntents.cancel(previous.payment.paymentIntentId);
          } catch (cancelError) {
            console.warn(`Could not cancel PaymentIntent for ${previous.orderNumber}:`, cancelError.message);
          }
        }
        previous.orderStatus = 'CANCELLED';
        previous.paymentStatus = 'CANCELLED';
        previous.payment.lastError = `Switched to ${method}`;
        recordStatus(previous, 'CANCELLED', { note: `Switched to ${method}` });
        await previous.save();
      }
    }

    const accessToken = crypto.randomBytes(24).toString('hex');
    // COD is confirmed straight away; the others wait for the provider payment link.
    const initialStatus = method === 'COD' ? 'CONFIRMED' : 'PENDING_PAYMENT';
    const order = new StoreOrder({
      orderNumber: generateOrderNumber(),
      accessToken,
      customer: req.customer?._id || null,
      email,
      shippingAddress,
      currency,
      ...orderFieldsFrom(quote),
      paymentStatus: 'PENDING',
      payment: { provider: method, amount: toMinorUnits(quote.totals.grandTotal) },
    });
    recordStatus(order, initialStatus, {
      note: method === 'COD' ? 'Pay with cash on delivery' : `Awaiting ${METHOD_NAMES[method]} payment`,
    });
    await order.save();
    // Offline orders are committed now, so hold their stock until they ship or are cancelled.
    await reserveOrderStock(order);
    await notifyOrderStatus(order);

    return res.status(201).json({
      ...publicQuote(quote, currency),
      orderNumber: order.orderNumber,
      accessToken,
      order: publicOrder(order),
    });
  } catch (error) {
    return sendError(res, error, 'Unable to place your order');
  }
}

async function getStoreOrder(req, res) {
  try {
    res.set('Cache-Control', 'no-store');
    const order = await StoreOrder.findOne({ orderNumber: String(req.params.orderNumber) }).select('+accessToken');
    if (!order || !tokensMatch(order.accessToken, req.get('x-order-token'))) {
      return res.status(404).json({ message: 'Order not found' });
    }

    // Pull the latest status from Stripe so the result page works even without webhooks.
    if (order.payment?.provider === 'STRIPE' && order.payment?.paymentIntentId
      && order.paymentStatus !== 'PAID' && process.env.STRIPE_SECRET_KEY) {
      const intent = await getStripe().paymentIntents.retrieve(order.payment.paymentIntentId);
      const updated = await applyPaymentIntent(order, intent);
      return res.json({ order: publicOrder(updated) });
    }

    return res.json({ order: publicOrder(order) });
  } catch (error) {
    return sendError(res, error, 'Unable to load the order');
  }
}

// Mounted with express.raw() so the signature can be verified against the exact payload.
async function handleStripeWebhook(req, res) {
  const webhookSecret = String(process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  if (!webhookSecret) {
    return res.status(503).json({ message: 'STRIPE_WEBHOOK_SECRET is not configured' });
  }

  let event;
  try {
    event = getStripe().webhooks.constructEvent(req.body, req.get('stripe-signature'), webhookSecret);
  } catch (error) {
    if (error instanceof StripeNotConfiguredError) return sendError(res, error);
    return res.status(400).json({ message: 'Invalid webhook signature' });
  }

  const handled = [
    'payment_intent.succeeded',
    'payment_intent.processing',
    'payment_intent.payment_failed',
    'payment_intent.canceled',
  ];

  try {
    if (handled.includes(event.type)) {
      const eventIntent = event.data.object;
      const order = await StoreOrder.findOne({ 'payment.paymentIntentId': eventIntent.id, 'payment.provider': 'STRIPE' });
      // Stripe can deliver events out of order. Reconcile with the current intent.
      const intent = order ? await getStripe().paymentIntents.retrieve(eventIntent.id) : eventIntent;
      if (!order && eventIntent.metadata?.orderNumber) {
        const pending = await StoreOrder.exists({ orderNumber: eventIntent.metadata.orderNumber, orderStatus: 'PENDING_PAYMENT' });
        if (pending) return res.status(503).json({ message: 'Order payment is not ready yet' });
      }
      if (!order) console.warn(`Stripe webhook: no order for PaymentIntent ${intent.id}`);
      // Ignore stale intents from orders that moved to another payment method.
      else if (order.payment?.provider === 'STRIPE' && order.payment.paymentIntentId === intent.id) {
        await applyPaymentIntent(order, intent);
      } else if (event.type === 'payment_intent.succeeded') {
        console.error(`Stripe webhook: retired PaymentIntent ${intent.id} succeeded for ${order.orderNumber}; refund manually.`);
      }
    }
    return res.json({ received: true });
  } catch (error) {
    console.error('Stripe webhook handling error:', error);
    return res.status(500).json({ message: 'Webhook handling failed' });
  }
}

module.exports = {
  getCheckoutConfig,
  quoteCheckout,
  createPaymentIntent,
  prepareCardOrder,
  placeStoreOrder,
  getStoreOrder,
  handleStripeWebhook,
};
