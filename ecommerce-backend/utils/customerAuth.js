const jwt = require('jsonwebtoken');
const crypto = require('crypto');

function getCustomerJwtSecret() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is not configured');
  }

  return process.env.JWT_SECRET;
}

function getCustomerJwtExpiresIn() {
  return process.env.CUSTOMER_JWT_EXPIRES_IN || process.env.JWT_EXPIRES_IN || '1d';
}

function getCustomerEmailVerificationExpiresIn() {
  return process.env.CUSTOMER_EMAIL_VERIFICATION_EXPIRES_IN || '1d';
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function buildSafeCustomer(customerDoc) {
  const customer = customerDoc && typeof customerDoc.toObject === 'function'
    ? customerDoc.toObject()
    : customerDoc;

  if (!customer) return null;

  return {
    id: customer._id,
    firstName: customer.firstName,
    lastName: customer.lastName,
    email: customer.email,
    phone: customer.phone,
    profileImage: customer.profileImage,
    status: customer.status,
    emailVerified: Boolean(customer.emailVerified),
    authProviders: Array.isArray(customer.authProviders)
      ? customer.authProviders.map((provider) => ({
        provider: provider.provider,
        email: provider.email || null,
        profileImage: provider.profileImage || null,
      }))
      : [],
    metadata: customer.metadata || {},
    lastLoginAt: customer.lastLoginAt || null,
    createdAt: customer.createdAt,
    updatedAt: customer.updatedAt,
  };
}

function createCustomerAuthToken(customer) {
  const customerId = String(customer._id || customer.id);

  return jwt.sign(
    {
      sub: customerId,
      customerId,
      userType: 'CUSTOMER',
    },
    getCustomerJwtSecret(),
    {
      expiresIn: getCustomerJwtExpiresIn(),
    }
  );
}

function createCustomerEmailVerificationToken(customer) {
  const customerId = String(customer._id || customer.id);

  return jwt.sign(
    {
      sub: customerId,
      customerId,
      type: 'CUSTOMER_EMAIL_VERIFY',
      userType: 'CUSTOMER',
    },
    getCustomerJwtSecret(),
    {
      expiresIn: getCustomerEmailVerificationExpiresIn(),
    }
  );
}

function verifyCustomerEmailVerificationToken(token) {
  const payload = jwt.verify(token, getCustomerJwtSecret());
  if (!payload || payload.type !== 'CUSTOMER_EMAIL_VERIFY' || payload.userType !== 'CUSTOMER') {
    throw new Error('Invalid customer email verification token');
  }

  return payload;
}

function createOAuthStateToken(channel) {
  return jwt.sign(
    {
      type: 'CUSTOMER_GOOGLE_OAUTH_STATE',
      channel: channel || null,
      nonce: crypto.randomBytes(24).toString('hex'),
    },
    getCustomerJwtSecret(),
    {
      expiresIn: '10m',
    }
  );
}

function verifyOAuthStateToken(token) {
  const payload = jwt.verify(token, getCustomerJwtSecret());
  if (!payload || payload.type !== 'CUSTOMER_GOOGLE_OAUTH_STATE') {
    throw new Error('Invalid OAuth state token');
  }

  return payload;
}

module.exports = {
  getCustomerJwtSecret,
  normalizeEmail,
  buildSafeCustomer,
  createCustomerAuthToken,
  createCustomerEmailVerificationToken,
  verifyCustomerEmailVerificationToken,
  createOAuthStateToken,
  verifyOAuthStateToken,
};
