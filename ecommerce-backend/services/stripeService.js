const Stripe = require('stripe');

let client = null;

class StripeNotConfiguredError extends Error {
  constructor(message = 'Online payments are not configured. Set STRIPE_SECRET_KEY on the server.') {
    super(message);
    this.statusCode = 503;
  }
}

function getStripe() {
  const secretKey = String(process.env.STRIPE_SECRET_KEY || '').trim();
  if (!/^(sk|rk)_(test|live)_\S+$/.test(secretKey)) throw new StripeNotConfiguredError();
  if (!client) client = new Stripe(secretKey);
  return client;
}

function getPublishableKey() {
  const key = String(process.env.STRIPE_PUBLISHABLE_KEY || '').trim();
  // Never return a secret or restricted key to the browser, even if misconfigured.
  const secret = String(process.env.STRIPE_SECRET_KEY || '').trim();
  const mode = /^(?:sk|rk)_(test|live)_/.exec(secret)?.[1];
  return mode && new RegExp(`^pk_${mode}_\\S+$`).test(key) ? key : null;
}

function getStoreCurrency() {
  return String(process.env.STRIPE_CURRENCY || 'AED').trim().toUpperCase();
}

function stripePaymentsReady() {
  const secret = String(process.env.STRIPE_SECRET_KEY || '').trim();
  const webhook = String(process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  return Boolean(getPublishableKey() && (!/^(sk|rk)_live_/.test(secret) || /^whsec_\S+$/.test(webhook)));
}

// Stripe expects the smallest currency unit (fils for AED).
function toMinorUnits(amount) {
  return Math.round(Number(amount || 0) * 100);
}

module.exports = {
  StripeNotConfiguredError,
  getStripe,
  getPublishableKey,
  getStoreCurrency,
  stripePaymentsReady,
  toMinorUnits,
};
