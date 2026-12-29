const test = require('node:test');
const assert = require('node:assert/strict');
const { getPublishableKey, stripePaymentsReady } = require('../services/stripeService');
const { checkoutRateLimit } = require('../middlewares/checkoutRateLimit');

test('only matching publishable keys are exposed and live payments require a webhook secret', () => {
  const saved = { ...process.env };
  try {
    process.env.STRIPE_SECRET_KEY = 'sk_test_example';
    process.env.STRIPE_PUBLISHABLE_KEY = 'sk_test_private';
    assert.equal(getPublishableKey(), null);
    process.env.STRIPE_PUBLISHABLE_KEY = 'pk_live_example';
    assert.equal(getPublishableKey(), null);
    process.env.STRIPE_PUBLISHABLE_KEY = 'pk_test_example';
    assert.equal(stripePaymentsReady(), true);
    process.env.STRIPE_SECRET_KEY = 'sk_live_example';
    process.env.STRIPE_PUBLISHABLE_KEY = 'pk_live_example';
    delete process.env.STRIPE_WEBHOOK_SECRET;
    assert.equal(stripePaymentsReady(), false);
    process.env.STRIPE_WEBHOOK_SECRET = 'whsec_example';
    assert.equal(stripePaymentsReady(), true);
  } finally {
    for (const key of ['STRIPE_SECRET_KEY', 'STRIPE_PUBLISHABLE_KEY', 'STRIPE_WEBHOOK_SECRET']) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
});

test('checkout rate limit rejects excess requests per client', () => {
  const limit = checkoutRateLimit(1);
  let status = 200;
  let calls = 0;
  const res = { set() { return this; }, status(code) { status = code; return this; }, json() { return this; } };
  limit({ ip: 'a' }, res, () => calls++);
  limit({ ip: 'a' }, res, () => calls++);
  limit({ ip: 'b' }, res, () => calls++);
  assert.equal(status, 429);
  assert.equal(calls, 2);
});
