const StoreOrder = require('../models/StoreOrder');
const Customer = require('../models/Customer');
const Product = require('../models/Product');
require('../models/Warehouse');
const {
  ORDER_STATUSES,
  ORDER_TRANSITIONS,
  OrderActionError,
  publicOrder,
  advanceOrder,
  recordStatus,
  notifyOrderStatus,
  reserveOrderStock,
} = require('../services/storeOrderService');
const { StripeNotConfiguredError } = require('../services/stripeService');

const PAYMENT_STATUSES = ['PENDING', 'PROCESSING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED'];
const PAYMENT_METHODS = ['STRIPE', 'TABBY', 'TAMARA', 'PAYPAL', 'COD'];
const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Card checkouts create an order before payment; unpaid ones are abandoned sessions, not real orders.
const ABANDONED_CARD_SESSION = {
  'payment.provider': 'STRIPE',
  paymentStatus: { $in: ['PENDING', 'FAILED', 'CANCELLED'] },
  orderStatus: { $in: ['PENDING_PAYMENT', 'CANCELLED'] },
};
const REAL_ORDERS = { $nor: [ABANDONED_CARD_SESSION] };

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

function adminOrder(order) {
  const customer = order.customer && typeof order.customer === 'object' && order.customer._id ? order.customer : null;
  return {
    ...publicOrder(order),
    _id: order._id,
    customer: customer ? {
      _id: customer._id,
      firstName: customer.firstName,
      lastName: customer.lastName,
      email: customer.email,
      phone: customer.phone,
    } : null,
    stockStatus: order.stockStatus || 'NONE',
    payment: {
      provider: order.payment?.provider,
      status: order.payment?.status,
      paymentIntentId: order.payment?.paymentIntentId,
      paymentMethodType: order.payment?.paymentMethodType,
      lastError: order.payment?.lastError,
      paidAt: order.payment?.paidAt,
    },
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
      allocations: (item.allocations || []).map((allocation) => ({
        warehouse: allocation.warehouse && typeof allocation.warehouse === 'object'
          ? { _id: allocation.warehouse._id, name: allocation.warehouse.name, code: allocation.warehouse.code }
          : { _id: allocation.warehouse },
        quantity: allocation.quantity,
      })),
    })),
    statusHistory: (order.statusHistory || []).map((entry) => ({
      status: entry.status,
      note: entry.note,
      actor: entry.actor,
      at: entry.at,
    })),
    nextStatuses: ORDER_TRANSITIONS[order.orderStatus] || [],
  };
}

async function listStoreOrders(req, res) {
  try {
    const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 100);
    const page = Math.max(Math.floor(Number(req.query.page) || 1), 1);
    const conditions = [];

    const { status, paymentStatus, paymentMethod, search, from, to, view = 'active' } = req.query;
    if (ORDER_STATUSES.includes(status)) conditions.push({ orderStatus: status });
    if (PAYMENT_STATUSES.includes(paymentStatus)) conditions.push({ paymentStatus });
    if (PAYMENT_METHODS.includes(paymentMethod)) conditions.push({ 'payment.provider': paymentMethod });
    if (view !== 'all') conditions.push({ $nor: [ABANDONED_CARD_SESSION] });

    const term = String(search || '').trim().slice(0, 80);
    if (term) {
      const pattern = { $regex: escapeRegex(term), $options: 'i' };
      conditions.push({
        $or: [
          { orderNumber: pattern },
          { email: pattern },
          { 'shippingAddress.fullName': pattern },
          { 'shippingAddress.phone': pattern },
        ],
      });
    }

    const createdAt = {};
    if (from && !Number.isNaN(Date.parse(from))) createdAt.$gte = new Date(from);
    if (to && !Number.isNaN(Date.parse(to))) {
      const end = new Date(to);
      end.setHours(23, 59, 59, 999);
      createdAt.$lte = end;
    }
    if (Object.keys(createdAt).length) conditions.push({ createdAt });

    const filter = conditions.length ? { $and: conditions } : {};
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const realOrders = { $nor: [ABANDONED_CARD_SESSION] };

    const [orders, total, statusCounts, revenue, todayCount, shortfallCount] = await Promise.all([
      StoreOrder.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit)
        .populate('customer', 'firstName lastName email phone'),
      StoreOrder.countDocuments(filter),
      StoreOrder.aggregate([{ $match: realOrders }, { $group: { _id: '$orderStatus', count: { $sum: 1 } } }]),
      StoreOrder.aggregate([
        { $match: { paymentStatus: 'PAID' } },
        { $group: { _id: '$currency', total: { $sum: '$grandTotal' }, count: { $sum: 1 } } },
      ]),
      StoreOrder.countDocuments({ ...realOrders, createdAt: { $gte: startOfToday } }),
      StoreOrder.countDocuments({ stockStatus: 'SHORTFALL', orderStatus: { $nin: ['CANCELLED', 'DELIVERED'] } }),
    ]);

    const byStatus = Object.fromEntries(ORDER_STATUSES.map((entry) => [entry, 0]));
    for (const row of statusCounts) byStatus[row._id] = row.count;

    return res.json({
      orders: orders.map(adminOrder),
      total,
      page,
      totalPages: Math.ceil(total / limit),
      stats: {
        byStatus,
        today: todayCount,
        awaitingFulfilment: byStatus.CONFIRMED + byStatus.PROCESSING,
        stockShortfall: shortfallCount,
        revenue: revenue.map((row) => ({ currency: row._id, total: Math.round(row.total * 100) / 100, orders: row.count })),
      },
    });
  } catch (error) {
    return sendError(res, error, 'Unable to load orders');
  }
}

async function getStoreDashboardSummary(_req, res) {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const startOfPeriod = new Date();
    startOfPeriod.setUTCHours(0, 0, 0, 0);
    startOfPeriod.setUTCDate(startOfPeriod.getUTCDate() - 6);

    const [
      totalOrders,
      today,
      paidOrders,
      pendingPayments,
      awaitingFulfilment,
      stockShortfall,
      activeProducts,
      customers,
      statusCounts,
      revenue,
      dailyOrders,
      dailyRevenue,
      recentOrders,
    ] = await Promise.all([
      StoreOrder.countDocuments(REAL_ORDERS),
      StoreOrder.countDocuments({ ...REAL_ORDERS, createdAt: { $gte: startOfToday } }),
      StoreOrder.countDocuments({ ...REAL_ORDERS, paymentStatus: 'PAID' }),
      StoreOrder.countDocuments({ ...REAL_ORDERS, paymentStatus: { $in: ['PENDING', 'PROCESSING'] } }),
      StoreOrder.countDocuments({
        ...REAL_ORDERS,
        orderStatus: { $in: ['CONFIRMED', 'PROCESSING'] },
      }),
      StoreOrder.countDocuments({
        ...REAL_ORDERS,
        stockStatus: 'SHORTFALL',
        orderStatus: { $nin: ['CANCELLED', 'DELIVERED'] },
      }),
      Product.countDocuments({ status: 'ACTIVE' }),
      Customer.countDocuments(),
      StoreOrder.aggregate([
        { $match: REAL_ORDERS },
        { $group: { _id: '$orderStatus', count: { $sum: 1 } } },
      ]),
      StoreOrder.aggregate([
        { $match: { ...REAL_ORDERS, paymentStatus: 'PAID' } },
        { $group: { _id: '$currency', total: { $sum: '$grandTotal' }, orders: { $sum: 1 } } },
        { $sort: { _id: 1 } },
      ]),
      StoreOrder.aggregate([
        {
          $match: {
            ...REAL_ORDERS,
            createdAt: { $gte: startOfPeriod },
          },
        },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Etc/UTC' } },
            orders: { $sum: 1 },
          },
        },
      ]),
      StoreOrder.aggregate([
        {
          $match: {
            ...REAL_ORDERS,
            paymentStatus: 'PAID',
            createdAt: { $gte: startOfPeriod },
          },
        },
        {
          $group: {
            _id: {
              date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Etc/UTC' } },
              currency: '$currency',
            },
            total: { $sum: '$grandTotal' },
          },
        },
        { $sort: { '_id.date': 1, '_id.currency': 1 } },
      ]),
      StoreOrder.find(REAL_ORDERS)
        .select('orderNumber shippingAddress.fullName email orderStatus paymentStatus currency grandTotal createdAt')
        .sort({ createdAt: -1 })
        .limit(6)
        .lean(),
    ]);

    const byStatus = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]));
    for (const row of statusCounts) byStatus[row._id] = row.count;

    const ordersByDate = new Map(dailyOrders.map((row) => [row._id, row.orders]));
    const revenueByDate = new Map();
    for (const row of dailyRevenue) {
      if (!revenueByDate.has(row._id.date)) revenueByDate.set(row._id.date, []);
      revenueByDate.get(row._id.date).push({
        currency: row._id.currency,
        total: Math.round(row.total * 100) / 100,
      });
    }
    const dailySales = Array.from({ length: 7 }, (_, index) => {
      const day = new Date(startOfPeriod);
      day.setUTCDate(day.getUTCDate() + index);
      const date = day.toISOString().slice(0, 10);
      return {
        date,
        orders: ordersByDate.get(date) || 0,
        revenue: revenueByDate.get(date) || [],
      };
    });

    return res.json({
      stats: {
        totalOrders,
        today,
        paidOrders,
        pendingPayments,
        awaitingFulfilment,
        stockShortfall,
        activeProducts,
        customers,
        byStatus,
        revenue: revenue.map((row) => ({
          currency: row._id,
          total: Math.round(row.total * 100) / 100,
          orders: row.orders,
        })),
        dailySales,
      },
      recentOrders: recentOrders.map((order) => ({
        _id: String(order._id),
        orderNumber: order.orderNumber,
        customerName: order.shippingAddress?.fullName || order.email,
        orderStatus: order.orderStatus,
        paymentStatus: order.paymentStatus,
        currency: order.currency,
        grandTotal: order.grandTotal,
        createdAt: order.createdAt,
      })),
    });
  } catch (error) {
    return sendError(res, error, 'Unable to load the store dashboard summary');
  }
}

async function loadOrder(orderNumber) {
  return StoreOrder.findOne({ orderNumber: String(orderNumber) })
    .populate('customer', 'firstName lastName email phone')
    .populate('items.allocations.warehouse', 'name code');
}

async function getStoreOrderAdmin(req, res) {
  try {
    const order = await loadOrder(req.params.orderNumber);
    if (!order) return res.status(404).json({ message: 'Order not found' });
    return res.json({ order: adminOrder(order) });
  } catch (error) {
    return sendError(res, error, 'Unable to load the order');
  }
}

async function updateStoreOrderStatus(req, res) {
  try {
    const status = String(req.body?.status || '').trim().toUpperCase();
    if (!ORDER_STATUSES.includes(status)) {
      return res.status(400).json({ message: `status must be one of ${ORDER_STATUSES.join(', ')}` });
    }

    const order = await StoreOrder.findOne({ orderNumber: String(req.params.orderNumber) });
    if (!order) return res.status(404).json({ message: 'Order not found' });

    await advanceOrder(order, {
      status,
      note: String(req.body?.note || '').trim(),
      carrier: req.body?.carrier,
      trackingNumber: req.body?.trackingNumber,
      performedBy: req.user?._id,
    });

    const fresh = await loadOrder(order.orderNumber);
    return res.json({ message: 'Order updated', order: adminOrder(fresh) });
  } catch (error) {
    return sendError(res, error, 'Unable to update the order');
  }
}

// COD and historical off-Stripe orders are confirmed manually once money arrives.
async function markStoreOrderPaid(req, res) {
  try {
    const order = await StoreOrder.findOne({ orderNumber: String(req.params.orderNumber) });
    if (!order) return res.status(404).json({ message: 'Order not found' });
    if (order.payment?.provider === 'STRIPE') {
      return res.status(409).json({ message: 'Card payments are confirmed automatically by Stripe' });
    }
    if (order.orderStatus === 'CANCELLED') {
      return res.status(409).json({ message: 'Cancelled orders cannot be marked as paid' });
    }
    if (order.paymentStatus === 'PAID') return res.json({ message: 'Order already paid', order: adminOrder(await loadOrder(order.orderNumber)) });

    order.paymentStatus = 'PAID';
    order.set('payment.paidAt', new Date());
    const confirmed = order.orderStatus === 'PENDING_PAYMENT';
    if (confirmed) recordStatus(order, 'CONFIRMED', { note: String(req.body?.note || 'Payment received'), actor: 'admin' });
    await order.save();
    await reserveOrderStock(order);
    if (confirmed) await notifyOrderStatus(order);

    return res.json({ message: 'Payment recorded', order: adminOrder(await loadOrder(order.orderNumber)) });
  } catch (error) {
    return sendError(res, error, 'Unable to record the payment');
  }
}

module.exports = {
  listStoreOrders,
  getStoreDashboardSummary,
  getStoreOrderAdmin,
  updateStoreOrderStatus,
  markStoreOrderPaid,
};
