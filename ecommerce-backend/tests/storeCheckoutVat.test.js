const test = require('node:test');
const assert = require('node:assert/strict');
const { priceCart, VAT_RATE } = require('../services/storeCheckoutService');

test('VAT is calculated on discounted goods and included in the total once', async () => {
  const quote = await priceCart([{ productId: 'elegant-oud', quantity: 1 }], 'OUDWOOD10', 'STRIPE');
  assert.equal(quote.totals.subtotal, 150);
  assert.equal(quote.totals.discount, 15);
  assert.deepEqual(quote.taxDetails, { rate: VAT_RATE, taxableAmount: 135, includedInPrices: false });
  const tax = Math.round((135 * VAT_RATE + Number.EPSILON) * 100) / 100;
  assert.equal(quote.totals.tax, tax);
  assert.equal(quote.totals.grandTotal, Math.round((135 + quote.totals.shipping + tax + quote.totals.paymentFee) * 100) / 100);
});
