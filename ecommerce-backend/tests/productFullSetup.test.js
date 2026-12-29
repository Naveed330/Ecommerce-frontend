const test = require('node:test');
const assert = require('node:assert/strict');

const mongoose = require('mongoose');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const ProductAttribute = require('../models/ProductAttribute');
const ProductAttributeOption = require('../models/ProductAttributeOption');
const Warehouse = require('../models/Warehouse');
const UserWarehouse = require('../models/UserWarehouse');
const inventoryService = require('../services/InventoryService');
const { createProductWithInventory } = require('../controllers/productController');

const serialTest = (name, fn) => test(name, { concurrency: false }, fn);

const IDS = {
  user: '66f1a2b3c4d5e6f789012301',
  warehouseA: '66f1a2b3c4d5e6f789012302',
  warehouseB: '66f1a2b3c4d5e6f789012303',
  attrSize: '66f1a2b3c4d5e6f789012304',
  attrColor: '66f1a2b3c4d5e6f789012305',
  optSizeM: '66f1a2b3c4d5e6f789012306',
  optSizeXL: '66f1a2b3c4d5e6f789012307',
  optSizeXXL: '66f1a2b3c4d5e6f789012308',
  optColorBlack: '66f1a2b3c4d5e6f789012309',
  product: '66f1a2b3c4d5e6f789012310',
  variant1: '66f1a2b3c4d5e6f789012311',
  variant2: '66f1a2b3c4d5e6f789012312',
  variant3: '66f1a2b3c4d5e6f789012313',
};

function makeSession() {
  return {
    committed: false,
    aborted: false,
    ended: false,
    _inTransaction: false,
    startTransaction() {
      this._inTransaction = true;
    },
    async commitTransaction() {
      this.committed = true;
      this._inTransaction = false;
    },
    async abortTransaction() {
      this.aborted = true;
      this._inTransaction = false;
    },
    inTransaction() {
      return this._inTransaction;
    },
    async endSession() {
      this.ended = true;
    },
  };
}

function makeRes() {
  return {
    statusCode: 200,
    payload: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.payload = body;
      return this;
    },
  };
}

function assertStatus(res, expected) {
  assert.equal(
    res.statusCode,
    expected,
    `Expected status ${expected}, got ${res.statusCode}. Payload: ${JSON.stringify(res.payload)}`
  );
}

function buildReq(overrides = {}) {
  const { body: bodyOverrides = {}, user: userOverrides = {}, ...restOverrides } = overrides;

  return {
    body: {
      name: 'Nike T-Shirt',
      hasVariants: true,
      variants: [
        {
          attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeM }],
          sellingPrice: 50,
          costPrice: 20,
          warehouses: [{ warehouse: IDS.warehouseA, quantity: 5 }],
        },
      ],
      ...bodyOverrides,
    },
    files: {},
    user: {
      _id: IDS.user,
      role: { name: 'Manager' },
      ...userOverrides,
    },
    ...restOverrides,
  };
}

function chainableFindResult(result) {
  return {
    select() {
      return this;
    },
    session() {
      return this;
    },
    lean() {
      return Promise.resolve(result);
    },
  };
}

function setupBaseMocks(t, opts = {}) {
  const originalStartSession = mongoose.startSession;
  const originalProductExists = Product.exists;
  const originalProductCreate = Product.create;
  const originalVariantExists = ProductVariant.exists;
  const originalVariantCreate = ProductVariant.create;
  const originalWarehouseExists = Warehouse.exists;
  const originalUserWarehouseExists = UserWarehouse.exists;
  const originalInitOpening = inventoryService.initializeOpeningBalance;
  const originalAttrFind = ProductAttribute.find;
  const originalAttrCountDocuments = ProductAttribute.countDocuments;
  const originalOptionFind = ProductAttributeOption.find;

  const session = makeSession();
  const createdVariants = [];
  const openingCalls = [];

  const optionOwnerMap = {
    [IDS.optSizeM]: IDS.attrSize,
    [IDS.optSizeXL]: IDS.attrSize,
    [IDS.optSizeXXL]: IDS.attrSize,
    [IDS.optColorBlack]: IDS.attrColor,
    ...(opts.optionOwnerMap || {}),
  };

  mongoose.startSession = async () => session;

  Product.exists = async () => false;
  Product.create = async () => [{ _id: IDS.product, name: 'Nike T-Shirt' }];

  ProductVariant.exists = async (query = {}) => {
    if (opts.duplicateSku && query.sku === opts.duplicateSku) return true;
    if (opts.duplicateBarcode && query.barcode === opts.duplicateBarcode) return true;
    return false;
  };

  let variantSeq = 0;
  ProductVariant.create = async (docs) => {
    const doc = Array.isArray(docs) ? docs[0] : docs;
    if (opts.failOnVariantCreateCall && variantSeq + 1 === opts.failOnVariantCreateCall) {
      throw new Error('forced variant failure');
    }

    variantSeq += 1;
    const id = variantSeq === 1 ? IDS.variant1 : variantSeq === 2 ? IDS.variant2 : IDS.variant3;
    const created = { _id: id, ...doc };
    createdVariants.push(created);
    return [created];
  };

  Warehouse.exists = async () => !opts.invalidWarehouse;
  UserWarehouse.exists = async () => !opts.noWarehouseAccess;

  ProductAttribute.find = (query) => {
    const ids = (query && query._id && Array.isArray(query._id.$in)) ? query._id.$in : [];
    const docs = ids.map((id) => ({ _id: id, status: 'ACTIVE' }));
    if (opts.invalidAttributeDocs) return chainableFindResult(docs.slice(0, Math.max(0, docs.length - 1)));
    return chainableFindResult(docs);
  };

  ProductAttribute.countDocuments = async (query = {}) => {
    const ids = (query && query._id && Array.isArray(query._id.$in)) ? query._id.$in : [];
    if (!Array.isArray(ids)) return 0;
    if (opts.invalidAttributeDocs) return Math.max(0, ids.length - 1);
    return ids.length;
  };

  ProductAttributeOption.find = (query) => {
    const ids = (query && query._id && Array.isArray(query._id.$in)) ? query._id.$in : [];
    const docs = ids
      .map((id) => ({ _id: id, attribute: optionOwnerMap[String(id)], status: 'ACTIVE' }))
      .filter((doc) => Boolean(doc.attribute));

    if (opts.invalidOptionDocs) return chainableFindResult(docs.slice(0, Math.max(0, docs.length - 1)));
    return chainableFindResult(docs);
  };

  inventoryService.initializeOpeningBalance = async (payload) => {
    openingCalls.push(payload);
    return {
      balance: { _id: `bal-${openingCalls.length}`, quantity: payload.quantity },
      transaction: { _id: `tx-${openingCalls.length}`, type: 'OPENING_BALANCE', quantity: payload.quantity },
    };
  };

  t.after(() => {
    mongoose.startSession = originalStartSession;
    Product.exists = originalProductExists;
    Product.create = originalProductCreate;
    ProductVariant.exists = originalVariantExists;
    ProductVariant.create = originalVariantCreate;
    Warehouse.exists = originalWarehouseExists;
    UserWarehouse.exists = originalUserWarehouseExists;
    inventoryService.initializeOpeningBalance = originalInitOpening;
    ProductAttribute.find = originalAttrFind;
    ProductAttribute.countDocuments = originalAttrCountDocuments;
    ProductAttributeOption.find = originalOptionFind;
  });

  return { session, createdVariants, openingCalls };
}

serialTest('Test 1: SKU omitted -> backend generates unique SKU', async (t) => {
  const ctx = setupBaseMocks(t);
  const req = buildReq();
  const res = makeRes();

  await createProductWithInventory(req, res);

  assertStatus(res, 201);
  assert.ok(ctx.createdVariants[0].sku);
  assert.match(ctx.createdVariants[0].sku, /^[A-Z0-9-]+$/);
});

serialTest('Test 2: SKU provided -> backend keeps provided SKU', async (t) => {
  const ctx = setupBaseMocks(t);
  const req = buildReq({
    body: {
      variants: [{
        sku: 'nike-blk-m',
        attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeM }],
        sellingPrice: 50,
        warehouses: [{ warehouse: IDS.warehouseA, quantity: 5 }],
      }],
    },
  });
  const res = makeRes();

  await createProductWithInventory(req, res);

  assertStatus(res, 201);
  assert.equal(ctx.createdVariants[0].sku, 'NIKE-BLK-M');
});

serialTest('Test 3: Duplicate SKU -> 409', async (t) => {
  setupBaseMocks(t, { duplicateSku: 'NIKE-BLK-M' });
  const req = buildReq({
    body: {
      variants: [{
        sku: 'NIKE-BLK-M',
        attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeM }],
        sellingPrice: 50,
        warehouses: [{ warehouse: IDS.warehouseA, quantity: 5 }],
      }],
    },
  });
  const res = makeRes();

  await createProductWithInventory(req, res);

  assertStatus(res, 409);
  assert.equal(res.payload.field, 'sku');
});

serialTest('Test 4: Barcode omitted -> backend generates unique barcode', async (t) => {
  const ctx = setupBaseMocks(t);
  const req = buildReq();
  const res = makeRes();

  await createProductWithInventory(req, res);

  assertStatus(res, 201);
  assert.ok(ctx.createdVariants[0].barcode);
  assert.match(ctx.createdVariants[0].barcode, /^INT-/);
});

serialTest('Test 5: Barcode provided -> backend keeps provided barcode', async (t) => {
  const ctx = setupBaseMocks(t);
  const req = buildReq({
    body: {
      variants: [{
        barcode: '6291234567890',
        attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeM }],
        sellingPrice: 50,
        warehouses: [{ warehouse: IDS.warehouseA, quantity: 5 }],
      }],
    },
  });
  const res = makeRes();

  await createProductWithInventory(req, res);

  assertStatus(res, 201);
  assert.equal(ctx.createdVariants[0].barcode, '6291234567890');
});

serialTest('Test 6: Duplicate barcode -> 409', async (t) => {
  setupBaseMocks(t, { duplicateBarcode: '6291234567890' });
  const req = buildReq({
    body: {
      variants: [{
        barcode: '6291234567890',
        attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeM }],
        sellingPrice: 50,
        warehouses: [{ warehouse: IDS.warehouseA, quantity: 5 }],
      }],
    },
  });
  const res = makeRes();

  await createProductWithInventory(req, res);

  assertStatus(res, 409);
  assert.equal(res.payload.field, 'barcode');
});

serialTest('Test 7: Invalid attribute ID -> 400', async (t) => {
  setupBaseMocks(t);
  const req = buildReq({
    body: {
      variants: [{
        attributes: [{ attribute: 'invalid-id', option: IDS.optSizeM }],
        sellingPrice: 50,
        warehouses: [{ warehouse: IDS.warehouseA, quantity: 5 }],
      }],
    },
  });
  const res = makeRes();

  await createProductWithInventory(req, res);

  assertStatus(res, 400);
});

serialTest('Test 8: Invalid option ID -> 400', async (t) => {
  setupBaseMocks(t);
  const req = buildReq({
    body: {
      variants: [{
        attributes: [{ attribute: IDS.attrSize, option: 'invalid-id' }],
        sellingPrice: 50,
        warehouses: [{ warehouse: IDS.warehouseA, quantity: 5 }],
      }],
    },
  });
  const res = makeRes();

  await createProductWithInventory(req, res);

  assertStatus(res, 400);
});

serialTest('Test 9: Option belongs to different attribute -> 400', async (t) => {
  setupBaseMocks(t, {
    optionOwnerMap: {
      [IDS.optSizeM]: IDS.attrColor,
    },
  });

  const req = buildReq({
    body: {
      variants: [{
        attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeM }],
        sellingPrice: 50,
        warehouses: [{ warehouse: IDS.warehouseA, quantity: 5 }],
      }],
    },
  });

  const res = makeRes();
  await createProductWithInventory(req, res);
  assertStatus(res, 400);
});

serialTest('Test 10: Same attribute twice inside one variant -> 400', async (t) => {
  setupBaseMocks(t);
  const req = buildReq({
    body: {
      variants: [{
        attributes: [
          { attribute: IDS.attrSize, option: IDS.optSizeM },
          { attribute: IDS.attrSize, option: IDS.optSizeXL },
        ],
        sellingPrice: 50,
        warehouses: [{ warehouse: IDS.warehouseA, quantity: 5 }],
      }],
    },
  });
  const res = makeRes();

  await createProductWithInventory(req, res);
  assertStatus(res, 400);
});

serialTest('Test 11: Duplicate variant combination -> 409', async (t) => {
  setupBaseMocks(t);
  const req = buildReq({
    body: {
      variants: [
        {
          attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeM }],
          sellingPrice: 50,
          warehouses: [{ warehouse: IDS.warehouseA, quantity: 5 }],
        },
        {
          attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeM }],
          sellingPrice: 55,
          warehouses: [{ warehouse: IDS.warehouseA, quantity: 10 }],
        },
      ],
    },
  });
  const res = makeRes();

  await createProductWithInventory(req, res);
  assertStatus(res, 409);
  assert.equal(res.payload.field, 'combinationKey');
});

serialTest('Test 12: Duplicate warehouse inside one variant -> 400', async (t) => {
  setupBaseMocks(t);
  const req = buildReq({
    body: {
      variants: [{
        attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeM }],
        sellingPrice: 50,
        warehouses: [
          { warehouse: IDS.warehouseA, quantity: 5 },
          { warehouse: IDS.warehouseA, quantity: 10 },
        ],
      }],
    },
  });
  const res = makeRes();

  await createProductWithInventory(req, res);
  assertStatus(res, 400);
});

serialTest('Test 13: User without warehouse access -> 403', async (t) => {
  setupBaseMocks(t, { noWarehouseAccess: true });
  const req = buildReq();
  const res = makeRes();

  await createProductWithInventory(req, res);
  assertStatus(res, 403);
});

serialTest('Test 14: M=5 XL=20 XXL=15 creates 3 variants and opening balances', async (t) => {
  const ctx = setupBaseMocks(t);
  const req = buildReq({
    body: {
      variants: [
        {
          attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeM }],
          sellingPrice: 50,
          warehouses: [{ warehouse: IDS.warehouseA, quantity: 5 }],
        },
        {
          attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeXL }],
          sellingPrice: 50,
          warehouses: [{ warehouse: IDS.warehouseA, quantity: 20 }],
        },
        {
          attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeXXL }],
          sellingPrice: 50,
          warehouses: [{ warehouse: IDS.warehouseA, quantity: 15 }],
        },
      ],
    },
  });
  const res = makeRes();

  await createProductWithInventory(req, res);

  assertStatus(res, 201);
  assert.equal(ctx.createdVariants.length, 3);
  assert.deepEqual(ctx.openingCalls.map((call) => call.quantity), [5, 20, 15]);
});

serialTest('Test 15: Failure during variant creation aborts transaction', async (t) => {
  const ctx = setupBaseMocks(t, { failOnVariantCreateCall: 2 });
  const req = buildReq({
    body: {
      variants: [
        {
          attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeM }],
          sellingPrice: 50,
          warehouses: [{ warehouse: IDS.warehouseA, quantity: 5 }],
        },
        {
          attributes: [{ attribute: IDS.attrSize, option: IDS.optSizeXL }],
          sellingPrice: 50,
          warehouses: [{ warehouse: IDS.warehouseA, quantity: 20 }],
        },
      ],
    },
  });

  const res = makeRes();
  await createProductWithInventory(req, res);

  assertStatus(res, 500);
  assert.equal(ctx.session.aborted, true);
  assert.equal(ctx.session.committed, false);
});

serialTest('Test 16: hasVariants false still creates one default variant', async (t) => {
  const ctx = setupBaseMocks(t);
  const req = buildReq({
    body: {
      name: 'Water Bottle',
      hasVariants: false,
      variants: [
        {
          sellingPrice: 20,
          costPrice: 5,
          warehouses: [{ warehouse: IDS.warehouseA, quantity: 100 }],
        },
      ],
    },
  });

  const res = makeRes();
  await createProductWithInventory(req, res);

  assertStatus(res, 201);
  assert.equal(ctx.createdVariants.length, 1);
  assert.equal(ctx.createdVariants[0].combinationKey, 'DEFAULT');
}
);

serialTest('Test 17: Product can be created without variants', async (t) => {
  const ctx = setupBaseMocks(t);
  const req = buildReq({
    body: {
      name: 'Gift Card',
      variants: [],
    },
  });
  const res = makeRes();

  await createProductWithInventory(req, res);

  assertStatus(res, 201);
  assert.equal(ctx.createdVariants.length, 0);
  assert.equal(ctx.openingCalls.length, 0);
  assert.equal(res.payload.message, 'Product created successfully');
  assert.deepEqual(res.payload.variants, []);
  assert.deepEqual(res.payload.inventory, []);
});

serialTest('Test 18: Variant can be created without warehouse stock', async (t) => {
  const ctx = setupBaseMocks(t);
  const req = buildReq({
    body: {
      name: 'Scent Sample',
      variants: [
        {
          name: 'Sample 10ml',
          sellingPrice: 15,
          costPrice: 5,
          warehouses: [],
        },
      ],
    },
  });
  const res = makeRes();

  await createProductWithInventory(req, res);

  assertStatus(res, 201);
  assert.equal(ctx.createdVariants.length, 1);
  assert.equal(ctx.openingCalls.length, 0);
});
