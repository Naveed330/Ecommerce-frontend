const test = require('node:test');
const assert = require('node:assert/strict');
const { saleSummary } = require('../services/storeProductService');

test('sale sections exclude expired and future offers', () => {
  const now = Date.now();
  const variant = { _id: 'a', sellingPrice: 80, compareAtPrice: 100 };
  assert.equal(saleSummary({ variants: [{ ...variant, saleEndsAt: new Date(now - 1000) }] }), null);
  assert.equal(saleSummary({ variants: [{ ...variant, saleStartsAt: new Date(now + 60000) }] }), null);
  assert.equal(saleSummary({ variants: [{ ...variant, saleEndsAt: new Date(now + 60000) }] }).price, 80);
});

test('a product remains on sale when another variant still has an active offer', () => {
  const product = saleSummary({ variants: [
    { _id: 'expired', sellingPrice: 50, compareAtPrice: 100, saleEndsAt: new Date(0) },
    { _id: 'active', sellingPrice: 80, compareAtPrice: 100, saleEndsAt: new Date(Date.now() + 60000) },
  ] });
  assert.equal(product.defaultVariantId, 'active');
  assert.equal(product.price, 80);
});
