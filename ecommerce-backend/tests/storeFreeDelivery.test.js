const test = require('node:test');
const assert = require('node:assert/strict');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const InventoryBalance = require('../models/InventoryBalance');
const { priceCart } = require('../services/storeCheckoutService');

test('checkout uses saved free delivery flags only for payable products', async (t) => {
  const free = 'a'.repeat(24);
  const regular = 'b'.repeat(24);
  const products = [
    { _id: free, name: 'Free', freeDelivery: true },
    { _id: regular, name: 'Regular', freeDelivery: false, paymentMethods: ['COD'] },
  ];
  const variants = products.map(({ _id }) => ({ _id, product: _id, sellingPrice: 100 }));
  const balances = variants.map(({ _id }) => ({ variant: _id, availableQuantity: 10 }));
  for (const [model, rows] of [[Product, products], [ProductVariant, variants], [InventoryBalance, balances]]) {
    t.mock.method(model, 'find', () => ({ lean: async () => rows }));
  }

  const a = { productId: free, quantity: 1 };
  const b = { productId: regular, quantity: 1, freeDelivery: true };
  assert.equal((await priceCart([a])).totals.shipping, 0);
  assert.equal((await priceCart([b])).totals.shipping, 20);
  assert.equal((await priceCart([a, b])).totals.shipping, 20);
  assert.equal((await priceCart([a, b], null, 'STRIPE')).totals.shipping, 20);
  assert.equal((await priceCart([{ ...b, quantity: 3 }])).totals.shipping, 0);
});
