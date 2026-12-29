const test = require('node:test');
const assert = require('node:assert/strict');
const ProductVariant = require('../models/ProductVariant');
const InventoryBalance = require('../models/InventoryBalance');
const { summarizeProducts } = require('../services/storeProductService');

test('product summary uses the cheapest available variant and includes variant stock', async (t) => {
  const productId = 'a'.repeat(24);
  const variants = [
    { _id: '1'.repeat(24), product: productId, sellingPrice: 50 },
    { _id: '2'.repeat(24), product: productId, sellingPrice: 100 },
    { _id: '3'.repeat(24), product: productId, sellingPrice: 150 },
  ];
  t.mock.method(ProductVariant, 'find', () => ({ lean: async () => variants }));
  t.mock.method(InventoryBalance, 'find', () => ({
    lean: async () => variants.slice(1).map((variant) => ({ variant: variant._id, availableQuantity: 5 })),
  }));
  const [summary] = await summarizeProducts([{ _id: productId, name: 'Shirt' }]);
  assert.equal(summary.price, 100);
  assert.equal(summary.defaultVariantId, variants[1]._id);
  assert.equal(summary.variants[0].stockSummary.status, 'OUT_OF_STOCK');
  assert.equal(summary.variants[1].stockSummary.totalAvailable, 5);
});
