const mongoose = require('mongoose');

const Product = require('../models/Product');
const ProductCollection = require('../models/ProductCollection');
const {
  KEY_PATTERN,
  CollectionInputError,
  toCollectionKey,
  ensureDefaultCollections,
  findCollectionByKeyOrId,
  orderProducts,
  resolveCollectionProducts,
} = require('../services/productCollectionService');

const SORTS = ['manual', 'newest', 'price_asc', 'price_desc', 'rating'];
const LAYOUTS = ['carousel', 'grid'];

function sendError(res, error, context) {
  if (error instanceof CollectionInputError) {
    return res.status(error.statusCode).json({ message: error.message });
  }
  if (error?.code === 11000) {
    return res.status(409).json({ message: 'Another collection already uses this key', field: 'key' });
  }
  if (error?.name === 'ValidationError' || error?.name === 'CastError') {
    return res.status(400).json({ message: error.message });
  }
  console.error(`${context} error:`, error);
  return res.status(500).json({ message: 'Internal server error' });
}

const text = (value, max) => String(value ?? '').trim().slice(0, max);
const bool = (value) => value === true || ['true', '1', 'on', 'yes'].includes(String(value).toLowerCase());

function applyCollectionFields(collection, body, { creating = false } = {}) {
  if (body.name !== undefined || creating) {
    const name = text(body.name, 80);
    if (!name) throw new CollectionInputError('Collection name is required');
    collection.name = name;
  }
  if (body.nameAr !== undefined) collection.nameAr = text(body.nameAr, 80);
  if (body.description !== undefined) collection.description = text(body.description, 300);
  if (body.descriptionAr !== undefined) collection.descriptionAr = text(body.descriptionAr, 300);

  if (body.key !== undefined || creating) {
    const key = toCollectionKey(body.key || collection.name);
    if (!key || !KEY_PATTERN.test(key)) {
      throw new CollectionInputError('Key may only contain letters, numbers and dashes, e.g. new-arrival');
    }
    collection.key = key;
  }

  if (body.isActive !== undefined) collection.isActive = bool(body.isActive);
  if (body.showOnHome !== undefined) collection.showOnHome = bool(body.showOnHome);
  if (body.homeLimit !== undefined) {
    const limit = Number(body.homeLimit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new CollectionInputError('homeLimit must be a whole number between 1 and 50');
    }
    collection.homeLimit = limit;
  }
  if (body.layout !== undefined) {
    if (!LAYOUTS.includes(body.layout)) throw new CollectionInputError('layout must be carousel or grid');
    collection.layout = body.layout;
  }
  if (body.sort !== undefined) {
    if (!SORTS.includes(body.sort)) throw new CollectionInputError(`sort must be one of ${SORTS.join(', ')}`);
    collection.sort = body.sort;
  }
  if (body.sortOrder !== undefined) {
    const order = Number(body.sortOrder);
    if (!Number.isFinite(order)) throw new CollectionInputError('sortOrder must be a number');
    collection.sortOrder = order;
  }
}

async function assertKeyAvailable(collection) {
  const clash = await ProductCollection.exists({ key: collection.key, _id: { $ne: collection._id } });
  if (clash) throw new CollectionInputError(`Another collection already uses the key "${collection.key}"`, 409);
}

async function productCounts() {
  const rows = await Product.aggregate([
    { $match: { status: { $ne: 'DELETED' }, collections: { $exists: true, $ne: [] } } },
    { $unwind: '$collections' },
    {
      $group: {
        _id: '$collections',
        total: { $sum: 1 },
        active: { $sum: { $cond: [{ $eq: ['$status', 'ACTIVE'] }, 1, 0] } },
      },
    },
  ]);
  return new Map(rows.map((row) => [String(row._id), { total: row.total, active: row.active }]));
}

const serialize = (collection, counts) => ({
  ...(collection.toObject ? collection.toObject() : collection),
  productCount: counts?.get(String(collection._id))?.total ?? 0,
  activeProductCount: counts?.get(String(collection._id))?.active ?? 0,
});

function findOr404(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ message: 'Invalid collection ID' });
    return null;
  }
  return ProductCollection.findById(req.params.id).then((collection) => {
    if (!collection) res.status(404).json({ message: 'Collection not found' });
    return collection;
  });
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

async function listCollections(_req, res) {
  try {
    const [collections, counts] = await Promise.all([
      ProductCollection.find().sort({ sortOrder: 1, createdAt: 1 }).lean(),
      productCounts(),
    ]);
    return res.json({ count: collections.length, collections: collections.map((entry) => serialize(entry, counts)) });
  } catch (error) {
    return sendError(res, error, 'List collections');
  }
}

async function getCollection(req, res) {
  try {
    const collection = await findOr404(req, res);
    if (!collection) return undefined;

    const products = await Product.find({ collections: collection._id, status: { $ne: 'DELETED' } })
      .select('name slug status images createdAt')
      .sort({ createdAt: -1 })
      .lean();
    const ordered = orderProducts(collection.toObject(), products).map((product) => ({
      _id: product._id,
      name: product.name,
      slug: product.slug,
      status: product.status,
      image: [...(product.images || [])].sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))[0]?.url || null,
    }));
    const counts = await productCounts();
    return res.json({ collection: serialize(collection, counts), products: ordered });
  } catch (error) {
    return sendError(res, error, 'Get collection');
  }
}

async function createCollection(req, res) {
  try {
    const last = await ProductCollection.findOne().sort({ sortOrder: -1 }).select('sortOrder').lean();
    const collection = new ProductCollection({ sortOrder: (last?.sortOrder ?? -1) + 1, updatedBy: req.user?._id || null });
    applyCollectionFields(collection, req.body || {}, { creating: true });
    await assertKeyAvailable(collection);
    await collection.save();
    return res.status(201).json({ message: 'Collection created', collection: serialize(collection) });
  } catch (error) {
    return sendError(res, error, 'Create collection');
  }
}

async function updateCollection(req, res) {
  try {
    const collection = await findOr404(req, res);
    if (!collection) return undefined;
    applyCollectionFields(collection, req.body || {});
    if (collection.isModified('key')) await assertKeyAvailable(collection);
    collection.updatedBy = req.user?._id || collection.updatedBy;
    await collection.save();
    return res.json({ message: 'Collection updated', collection: serialize(collection, await productCounts()) });
  } catch (error) {
    return sendError(res, error, 'Update collection');
  }
}

async function deleteCollection(req, res) {
  try {
    const collection = await findOr404(req, res);
    if (!collection) return undefined;
    // Products stay; they only lose this collection.
    const { modifiedCount } = await Product.updateMany(
      { collections: collection._id },
      { $pull: { collections: collection._id } },
    );
    await collection.deleteOne();
    return res.json({ message: 'Collection deleted', productsUpdated: modifiedCount });
  } catch (error) {
    return sendError(res, error, 'Delete collection');
  }
}

// Replaces the collection's products with `productIds` (in that order, which is used for manual sorting).
async function setCollectionProducts(req, res) {
  try {
    const collection = await findOr404(req, res);
    if (!collection) return undefined;

    const raw = Array.isArray(req.body?.productIds) ? req.body.productIds.map(String) : null;
    if (!raw || raw.some((id) => !mongoose.isValidObjectId(id))) {
      return res.status(400).json({ message: 'productIds must be an array of product IDs' });
    }
    const productIds = [...new Set(raw)];
    const found = await Product.countDocuments({ _id: { $in: productIds }, status: { $ne: 'DELETED' } });
    if (found !== productIds.length) return res.status(404).json({ message: 'One or more products were not found' });

    await Product.updateMany(
      { collections: collection._id, _id: { $nin: productIds } },
      { $pull: { collections: collection._id } },
    );
    if (productIds.length) {
      await Product.updateMany({ _id: { $in: productIds } }, { $addToSet: { collections: collection._id } });
    }
    collection.productOrder = productIds;
    collection.updatedBy = req.user?._id || collection.updatedBy;
    await collection.save();

    req.params.id = String(collection._id);
    return getCollection(req, res);
  } catch (error) {
    return sendError(res, error, 'Set collection products');
  }
}

async function reorderCollections(req, res) {
  try {
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : null;
    if (!ids || !ids.length || ids.some((id) => !mongoose.isValidObjectId(id)) || new Set(ids).size !== ids.length) {
      return res.status(400).json({ message: 'ids must be a non-empty array of unique collection IDs' });
    }
    const total = await ProductCollection.countDocuments({ _id: { $in: ids } });
    if (total !== ids.length) return res.status(404).json({ message: 'One or more collections were not found' });
    await ProductCollection.bulkWrite(ids.map((id, index) => ({
      updateOne: { filter: { _id: id }, update: { $set: { sortOrder: index } } },
    })));
    return res.json({ message: 'Collections reordered' });
  } catch (error) {
    return sendError(res, error, 'Reorder collections');
  }
}

async function seedDefaultCollections(req, res) {
  try {
    const created = await ensureDefaultCollections(req.user?._id || null);
    return res.status(created ? 201 : 200).json({
      message: created ? `Created ${created} default collection${created === 1 ? '' : 's'}` : 'Default collections already exist',
      created,
    });
  } catch (error) {
    return sendError(res, error, 'Seed default collections');
  }
}

// ---------------------------------------------------------------------------
// Public storefront
// ---------------------------------------------------------------------------

const publicCollection = (collection) => ({
  _id: collection._id,
  key: collection.key,
  name: collection.name,
  nameAr: collection.nameAr,
  description: collection.description,
  descriptionAr: collection.descriptionAr,
  layout: collection.layout,
  homeLimit: collection.homeLimit,
  sort: collection.sort,
});

// GET /api/store/collections?home=1&withProducts=1
async function listStoreCollections(req, res) {
  try {
    const filter = { isActive: true };
    if (bool(req.query.home)) filter.showOnHome = true;
    const collections = await ProductCollection.find(filter).sort({ sortOrder: 1, createdAt: 1 }).lean();

    if (!bool(req.query.withProducts)) {
      return res.json({ collections: collections.map(publicCollection) });
    }
    const withProducts = await Promise.all(collections.map(async (collection) => ({
      ...publicCollection(collection),
      products: await resolveCollectionProducts(collection, req.query.limit || collection.homeLimit),
    })));
    return res.json({ collections: withProducts });
  } catch (error) {
    return sendError(res, error, 'List store collections');
  }
}

async function getStoreCollection(req, res) {
  try {
    const collection = await findCollectionByKeyOrId(req.params.key, { isActive: true });
    if (!collection) return res.status(404).json({ message: 'Collection not found' });
    return res.json({ collection: publicCollection(collection) });
  } catch (error) {
    return sendError(res, error, 'Get store collection');
  }
}

module.exports = {
  listCollections,
  getCollection,
  createCollection,
  updateCollection,
  deleteCollection,
  setCollectionProducts,
  reorderCollections,
  seedDefaultCollections,
  listStoreCollections,
  getStoreCollection,
};
