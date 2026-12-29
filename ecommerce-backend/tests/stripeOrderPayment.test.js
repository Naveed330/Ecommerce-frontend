const test = require('node:test');
const assert = require('node:assert/strict');
const StoreOrder = require('../models/StoreOrder');
const { getStripe } = require('../services/stripeService');
const { createPaymentIntent } = require('../controllers/storeCheckoutController');

test('payment uses the authenticated saved order total', async (t) => {
  const saved = { ...process.env };
  process.env.STRIPE_SECRET_KEY = 'sk_test_example';
  process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_example';
  t.after(() => {
    for (const key of ['STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY']) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  });
  const order = { _id: 'a'.repeat(24), orderNumber: 'OW-TEST', accessToken: 'private',
    orderStatus: 'PENDING_PAYMENT', currency: 'AED', grandTotal: 114, email: 'test@example.com',
    payment: { provider: 'STRIPE', paymentIntentId: null } };
  t.mock.method(StoreOrder, 'findOne', () => ({ select: async () => order }));
  t.mock.method(StoreOrder, 'updateOne', async () => ({ matchedCount: 1 }));
  const create = t.mock.method(getStripe().paymentIntents, 'create', async () => ({
    id: 'pi_test', amount: 11400, currency: 'aed', status: 'requires_payment_method', client_secret: 'test_secret',
  }));
  const response = () => ({ code: 200, set() { return this; }, status(code) { this.code = code; return this; },
    json(data) { this.data = data; return this; } });
  const denied = response();
  await createPaymentIntent({ body: { orderNumber: 'OW-TEST' }, get: () => 'wrong' }, denied);
  assert.equal(denied.code, 404);
  assert.equal(create.mock.callCount(), 0);
  const res = response();
  await createPaymentIntent({ body: { orderNumber: 'OW-TEST', amount: 1 }, get: () => 'private' }, res);
  assert.equal(create.mock.calls[0].arguments[0].amount, 11400);
  assert.deepEqual(create.mock.calls[0].arguments[0].allowed_payment_method_types, ['card']);
  assert.equal('payment_method_types' in create.mock.calls[0].arguments[0], false);
  assert.equal(res.data.clientSecret, 'test_secret');
});
