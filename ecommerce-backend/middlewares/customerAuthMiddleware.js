const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

const Customer = require('../models/Customer');
const { getCustomerJwtSecret } = require('../utils/customerAuth');

function isCustomerAuth(req, res, next) {
  const authorization = req.get('authorization');
  const [scheme, token] = authorization ? authorization.split(' ') : [];

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Customer authentication required' });
  }

  try {
    const payload = jwt.verify(token, getCustomerJwtSecret());
    if (payload.userType !== 'CUSTOMER') {
      return res.status(401).json({ message: 'Invalid customer token' });
    }

    const customerId = payload.customerId || payload.sub;
    if (!mongoose.isValidObjectId(customerId)) {
      return res.status(401).json({ message: 'Invalid customer token subject' });
    }

    req.customerAuth = {
      ...payload,
      customerId,
    };

    return next();
  } catch (_error) {
    return res.status(401).json({ message: 'Invalid or expired customer token' });
  }
}

async function loadActiveCustomer(req, res, next) {
  try {
    const customer = await Customer.findById(req.customerAuth.customerId);

    if (!customer) {
      return res.status(401).json({ message: 'Customer not found' });
    }

    if (customer.status !== 'ACTIVE') {
      return res.status(403).json({ message: `Customer is ${String(customer.status).toLowerCase()}` });
    }

    req.customer = customer;
    return next();
  } catch (error) {
    console.error('Load active customer error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

// Like isCustomerAuth + loadActiveCustomer, but never rejects: guests simply continue without req.customer.
async function attachOptionalCustomer(req, _res, next) {
  const authorization = req.get('authorization');
  const [scheme, token] = authorization ? authorization.split(' ') : [];
  if (scheme !== 'Bearer' || !token) return next();

  try {
    const payload = jwt.verify(token, getCustomerJwtSecret());
    const customerId = payload.customerId || payload.sub;
    if (payload.userType !== 'CUSTOMER' || !mongoose.isValidObjectId(customerId)) return next();

    const customer = await Customer.findById(customerId);
    if (customer && customer.status === 'ACTIVE') {
      req.customerAuth = { ...payload, customerId };
      req.customer = customer;
    }
  } catch (_error) {
    // Expired/invalid tokens are treated as a guest session.
  }
  return next();
}

module.exports = {
  isCustomerAuth,
  loadActiveCustomer,
  attachOptionalCustomer,
};
