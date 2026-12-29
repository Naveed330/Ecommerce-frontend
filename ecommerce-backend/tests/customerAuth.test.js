const test = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

const {
  createCustomerAuthToken,
  buildSafeCustomer,
} = require('../utils/customerAuth');
const { isCustomerAuth } = require('../middlewares/customerAuthMiddleware');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret';

function createResRecorder() {
  return {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.payload = body;
      return this;
    },
  };
}

test('createCustomerAuthToken creates a CUSTOMER-scoped JWT', () => {
  const token = createCustomerAuthToken({ _id: '507f1f77bcf86cd799439011' });
  const payload = jwt.verify(token, process.env.JWT_SECRET);

  assert.equal(payload.userType, 'CUSTOMER');
  assert.equal(payload.customerId, '507f1f77bcf86cd799439011');
});

test('isCustomerAuth accepts CUSTOMER tokens and sets req.customerAuth', () => {
  const token = createCustomerAuthToken({ _id: '507f1f77bcf86cd799439011' });
  const req = {
    get(header) {
      if (header.toLowerCase() === 'authorization') {
        return `Bearer ${token}`;
      }
      return null;
    },
  };
  const res = createResRecorder();

  let nextCalled = false;
  isCustomerAuth(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.customerAuth.customerId, '507f1f77bcf86cd799439011');
});

test('isCustomerAuth rejects non-customer tokens', () => {
  const token = jwt.sign(
    {
      sub: '507f1f77bcf86cd799439011',
      userType: 'USER',
    },
    process.env.JWT_SECRET,
    { expiresIn: '1d' }
  );

  const req = {
    get(header) {
      if (header.toLowerCase() === 'authorization') {
        return `Bearer ${token}`;
      }
      return null;
    },
  };
  const res = createResRecorder();

  let nextCalled = false;
  isCustomerAuth(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
  assert.equal(res.payload.message, 'Invalid customer token');
});

test('buildSafeCustomer omits passwordHash and provider IDs', () => {
  const safe = buildSafeCustomer({
    _id: '507f1f77bcf86cd799439011',
    firstName: 'Jane',
    lastName: 'Doe',
    email: 'jane@example.com',
    phone: '123',
    profileImage: null,
    status: 'ACTIVE',
    emailVerified: true,
    passwordHash: 'hidden',
    authProviders: [
      {
        provider: 'LOCAL',
        providerId: null,
        email: 'jane@example.com',
      },
      {
        provider: 'GOOGLE',
        providerId: 'google-sub-id',
        email: 'jane@example.com',
      },
    ],
  });

  assert.equal(safe.passwordHash, undefined);
  assert.equal(safe.authProviders[1].providerId, undefined);
});
