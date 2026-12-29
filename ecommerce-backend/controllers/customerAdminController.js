const Customer = require('../models/Customer');
const StoreOrder = require('../models/StoreOrder');

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function listCustomers(req, res) {
  try {
    const pageValue = Number.parseInt(req.query.page, 10);
    const limitValue = Number.parseInt(req.query.limit, 10);
    const page = Number.isFinite(pageValue) ? Math.max(1, pageValue) : 1;
    const limit = Number.isFinite(limitValue) ? Math.min(100, Math.max(1, limitValue)) : 20;
    const search = String(req.query.search || '').trim().slice(0, 80);
    const filter = {};

    if (search) {
      const pattern = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [
        { firstName: pattern },
        { lastName: pattern },
        { email: pattern },
        { phone: pattern },
      ];
    }

    const [customers, total] = await Promise.all([
      Customer.find(filter)
        .select('firstName lastName email phone status emailVerified authProviders createdAt lastLoginAt')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      Customer.countDocuments(filter),
    ]);

    const orderCounts = customers.length
      ? await StoreOrder.aggregate([
        { $match: { customer: { $in: customers.map((customer) => customer._id) } } },
        { $group: { _id: '$customer', count: { $sum: 1 } } },
      ])
      : [];
    const countByCustomer = new Map(orderCounts.map((row) => [String(row._id), row.count]));

    return res.json({
      customers: customers.map((customer) => ({
        _id: String(customer._id),
        firstName: customer.firstName || '',
        lastName: customer.lastName || '',
        email: customer.email,
        phone: customer.phone || '',
        status: customer.status,
        emailVerified: Boolean(customer.emailVerified),
        authProviders: (customer.authProviders || []).map((provider) => provider.provider),
        orderCount: countByCustomer.get(String(customer._id)) || 0,
        createdAt: customer.createdAt,
        lastLoginAt: customer.lastLoginAt,
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Unable to load admin customers:', error);
    return res.status(500).json({ message: 'Unable to load customers' });
  }
}

module.exports = { listCustomers };
