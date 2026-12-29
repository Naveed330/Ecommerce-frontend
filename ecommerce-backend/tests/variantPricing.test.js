const test = require('node:test');
const assert = require('node:assert/strict');
const { discountFields } = require('../services/variantPricing');

test('discount uses regular price, rounds once and ignores a supplied total', () => {
  assert.deepEqual(discountFields({ regularPrice: '99.95', discountPercentage: '10', sellingPrice: 1 }),
    { sellingPrice: 89.96, compareAtPrice: 99.95, discountPercentage: 10 });
  assert.equal(discountFields({ regularPrice: 200, discountPercentage: 12.5 }).sellingPrice, 175);
  assert.equal(discountFields({ sellingPrice: 200, discountPercentage: 100 }).sellingPrice, 0);
});

test('editing and clearing use the original amount and preserve untouched records', () => {
  const previous = { sellingPrice: 80, compareAtPrice: 100 };
  assert.equal(discountFields({ discountPercentage: 30 }, previous).sellingPrice, 70);
  assert.deepEqual(discountFields({ discountPercentage: '0' }, previous),
    { sellingPrice: 100, compareAtPrice: null, discountPercentage: 0 });
  assert.deepEqual(discountFields({ name: 'Updated' }, previous), {});
});

test('invalid percentages cannot be saved', () => {
  for (const value of [-1, 100.01, 15.456, 'NaN', null, true, '']) {
    assert.throws(() => discountFields({ regularPrice: 100, discountPercentage: value }), { statusCode: 400 });
  }
});

test('catalog and checkout use the same saved sale price and keep other variants at full price', async (t) => {
  const Product = require('../models/Product');
  const ProductVariant = require('../models/ProductVariant');
  const InventoryBalance = require('../models/InventoryBalance');
  const { priceCart } = require('../services/storeCheckoutService');
  const { listStoreProducts } = require('../controllers/storeCatalogController');
  const productId = 'a'.repeat(24);
  const products = [{ _id: productId, name: 'Test', categories: [
    { _id: 'category', name: 'Test', slug: 'test', status: 'ACTIVE' },
  ] }];
  const variants = [
    { _id: 'b'.repeat(24), product: productId, ...discountFields({ regularPrice: 200, discountPercentage: 12.5 }) },
    { _id: 'c'.repeat(24), product: productId, sellingPrice: 210 },
  ];
  const balances = variants.map((v) => ({ variant: v._id, availableQuantity: 5 }));
  for (const [model, rows] of [[Product, products], [ProductVariant, variants], [InventoryBalance, balances]]) {
    t.mock.method(model, 'find', () => ({
      populate() { return this; }, sort() { return this; }, lean: async () => rows,
    }));
  }
  const res = { status(code) { this.code = code; return this; }, json(data) { this.data = data; } };
  await listStoreProducts({ query: { includeCategoryPreviews: '1' } }, res);
  assert.equal(res.code, 200);
  const card = res.data.categoryPreviews[0].products[0];
  assert.equal(card.price, 175);
  assert.equal(card.compareAtPrice, 200);
  assert.equal(card.discountPercentage, 12.5);
  assert.equal(card.variants[1].sellingPrice, 210);
  const quote = await priceCart(variants.map((v) => ({ productId, variantId: v._id, quantity: 1 })));
  assert.equal(quote.totals.subtotal, 385);
});
