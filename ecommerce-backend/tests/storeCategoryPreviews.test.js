const test = require('node:test');
const assert = require('node:assert/strict');
const Product = require('../models/Product');
const Category = require('../models/Category');
const ProductVariant = require('../models/ProductVariant');
const InventoryBalance = require('../models/InventoryBalance');
const { listStoreProducts } = require('../controllers/storeCatalogController');

const active = { _id: 'category-a', name: 'Fragrance', slug: 'fragrance', status: 'ACTIVE', sortOrder: 2 };
const other = { _id: 'category-b', name: 'Gifts', slug: 'gifts', status: 'ACTIVE', sortOrder: 1 };
const inactive = { _id: 'category-c', name: 'Hidden', slug: 'hidden', status: 'INACTIVE' };

function response() {
  return {
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; },
  };
}

test('search includes active category names alongside product text and preserves filters', async (t) => {
  t.mock.method(Category, 'distinct', async (field, filter) => {
    assert.equal(field, '_id');
    assert.equal(filter.status, 'ACTIVE');
    assert.deepEqual(filter.name, { $regex: 'FraG\\+', $options: 'i' });
    return [active._id, other._id];
  });
  t.mock.method(Product, 'find', (filter) => {
    assert.equal(filter.status, 'ACTIVE');
    assert.equal(filter.isFeatured, true);
    assert.ok(filter.$or.some((condition) => condition.name));
    assert.deepEqual(filter.$or.find((condition) => condition.categories),
      { categories: { $in: [active._id, other._id] } });
    return {
      populate() { return this; },
      sort() { return this; },
      lean: async () => [],
    };
  });
  const res = response();
  await listStoreProducts({ query: { search: ' FraG+ ', featured: '1' } }, res);
  assert.equal(res.statusCode, 200);
});

function mockCatalog(t, products, variants) {
  t.mock.method(Product, 'find', (filter) => {
    assert.equal(filter.status, 'ACTIVE');
    return {
      populate() { return this; },
      sort() { return this; },
      lean: async () => products,
    };
  });
  t.mock.method(ProductVariant, 'find', (filter) => {
    assert.equal(filter.status, 'ACTIVE');
    return { lean: async () => variants };
  });
  t.mock.method(InventoryBalance, 'find', () => ({ lean: async () => [] }));
}

test('category previews group all matching purchasable products, not just the current page', async (t) => {
  const products = Array.from({ length: 6 }, (_, index) => ({
    _id: `product-${index}`,
    name: `Product ${index}`,
    slug: `product-${index}`,
    deliveryType: ['EXPRESS', 'NORMAL'][index],
    freeDelivery: [true, false][index],
    categories: index === 5 ? [other, inactive] : [active, inactive],
    images: index === 0 ? [{ url: '/uploaded.jpg' }] : [],
    createdAt: new Date(2026, 0, 10 - index),
  }));
  products.push({ _id: 'no-variant', name: 'No variant', slug: 'no-variant', categories: [other], createdAt: new Date(2026, 0, 11) });
  const variants = products.slice(0, 6).map((product) => ({
    _id: `variant-${product._id}`, product: product._id, sellingPrice: product._id === 'product-0' ? 99 : 350,
  }));
  mockCatalog(t, products, variants);
  const res = response();
  await listStoreProducts({ query: { includeCategoryPreviews: '1', limit: '1', sort: 'newest' } }, res);

  assert.equal(res.statusCode, 200);
  assert.equal(res.payload.products.length, 1);
  assert.equal(res.payload.products[0].freeDelivery, true);
  const previews = res.payload.categoryPreviews[1].products;
  assert.deepEqual(previews.map((p) => p.freeDelivery), [true, false, false, false]);
  assert.deepEqual(previews.map((p) => p.variants[0].freeDelivery), [true, false, false, false]);
  assert.equal(res.payload.products[0].deliveryType, 'EXPRESS');
  assert.deepEqual(res.payload.categoryPreviews[1].products.map((p) => p.deliveryType),
    ['EXPRESS', 'NORMAL', 'NORMAL', 'NORMAL']);
  assert.equal(res.payload.total, 6);
  assert.deepEqual(res.payload.categoryPreviews.map((category) => category.slug), ['gifts', 'fragrance']);
  assert.deepEqual(res.payload.categoryPreviews[0].products.map((product) => product._id), ['product-5']);
  assert.deepEqual(res.payload.categoryPreviews[1].products.map((product) => product._id), [
    'product-0', 'product-1', 'product-2', 'product-3',
  ]);
  assert.equal(res.payload.categoryPreviews[1].products[0].images[0].url, '/uploaded.jpg');
});

test('empty catalogs return empty previews only when requested', async (t) => {
  mockCatalog(t, [], []);
  const withPreviews = response();
  await listStoreProducts({ query: { includeCategoryPreviews: '1' } }, withPreviews);
  assert.deepEqual(withPreviews.payload.categoryPreviews, []);

  const withoutPreviews = response();
  await listStoreProducts({ query: {} }, withoutPreviews);
  assert.equal('categoryPreviews' in withoutPreviews.payload, false);
});
test('delivery filters constrain the active product query independently and together', async (t) => {
  mockCatalog(t, [], []);
  for (const [query, expected] of [
    [{ freeDelivery: 'false', expressDelivery: '0' }, {}],
    [{ freeDelivery: 'true' }, { freeDelivery: true }],
    [{ expressDelivery: 'true' }, { deliveryType: 'EXPRESS' }],
    [{ freeDelivery: '1', expressDelivery: '1' }, { freeDelivery: true, deliveryType: 'EXPRESS' }],
  ]) {
    const res = response();
    await listStoreProducts({ query }, res);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(Product.find.mock.calls.at(-1).arguments[0], { status: 'ACTIVE', ...expected });
  }
});

test('minimum discount includes the threshold and filters before pagination', async (t) => {
  const products = [0, 10, 20, 30].map((amount) => ({ _id: 'p' + amount, name: String(amount) }));
  const variants = products.map(({ _id, name }) => ({
    _id: 'v' + name, product: _id, sellingPrice: 100 - Number(name), compareAtPrice: 100,
    discountPercentage: name === '20' ? 20 : null,
  }));
  mockCatalog(t, products, variants);
  for (const [minDiscount, total] of [['10', 3], ['20', 2], ['40', 0], [undefined, 4]]) {
    const res = response();
    await listStoreProducts({ query: { minDiscount, limit: '1', sort: 'discount' } }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.payload.total, total);
    assert.equal(res.payload.totalPages, total);
    assert.deepEqual(res.payload.products.map((item) => item.name), total ? ['30'] : []);
  }
});
