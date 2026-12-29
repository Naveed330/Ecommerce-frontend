const test = require('node:test');
const assert = require('node:assert/strict');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const InventoryBalance = require('../models/InventoryBalance');
const { priceCart } = require('../services/storeCheckoutService');

test('card checkout includes multiple products and repeated quantities with legacy payment settings', async (t) => {
  const first = 'a'.repeat(24);
  const second = 'b'.repeat(24);
  const products = [
    { _id: first, name: 'First', paymentMethods: ['COD'] },
    { _id: second, name: 'Second', paymentMethods: ['PAYPAL', 'TABBY'] },
  ];
  const variants = products.map(({ _id }) => ({ _id, product: _id, sellingPrice: 100 }));
  const balances = variants.map(({ _id }) => ({ variant: _id, availableQuantity: 3 }));
  for (const [model, rows] of [[Product, products], [ProductVariant, variants], [InventoryBalance, balances]]) {
    t.mock.method(model, 'find', () => ({ lean: async () => rows }));
  }
  const quote = await priceCart([
    { productId: first, quantity: 2 },
    { productId: second, quantity: 1 },
  ], null, 'STRIPE');
  assert.equal(quote.lines.length, 2);
  assert.ok(quote.items.every((item) => item.available && item.included && item.paymentMethods.includes('STRIPE')));
  assert.equal(quote.totals.subtotal, 300);

  const repeated = await priceCart([
    { productId: first, quantity: 1 },
    { productId: first, quantity: 2 },
  ], null, 'STRIPE');
  assert.ok(repeated.items.every((item) => item.included));
  assert.equal(repeated.totals.subtotal, 300);

  const shortage = await priceCart([
    { productId: first, quantity: 2 },
    { productId: first, quantity: 2 },
  ], null, 'STRIPE');
  assert.equal(shortage.items[1].reason, 'out_of_stock');
});
