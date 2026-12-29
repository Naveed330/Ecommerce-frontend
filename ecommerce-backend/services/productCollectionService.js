const mongoose = require('mongoose');

const Product = require('../models/Product');
const ProductCollection = require('../models/ProductCollection');
const { summarizeProducts } = require('./storeProductService');

const DEFAULT_COLLECTIONS = [
  {
    key: 'new-arrival',
    name: 'New Arrival',
    nameAr: 'وصل حديثاً',
    description: 'Fresh blends that just landed in the boutique',
    descriptionAr: 'تركيبات جديدة وصلت للتو إلى البوتيك',
    sort: 'newest',
    sortOrder: 0,
  },
  {
    key: 'recommended',
    name: 'Recommended',
    nameAr: 'موصى به',
    description: "Hand-picked scents we think you'll love",
    descriptionAr: 'عطور مختارة بعناية نعتقد أنها ستعجبك',
    sort: 'manual',
    sortOrder: 1,
  },
  {
    key: 'packages',
    name: 'Packages',
    nameAr: 'الباقات',
    description: 'Curated gift sets at special prices',
    descriptionAr: 'مجموعات هدايا مختارة بأسعار خاصة',
    sort: 'manual',
    sortOrder: 2,
  },
];

class CollectionInputError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

const KEY_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function toCollectionKey(value) {
  return String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

// Creates the standard collections that don't exist yet. Existing ones (by key) are left untouched.
async function ensureDefaultCollections(userId = null) {
  const result = await ProductCollection.bulkWrite(DEFAULT_COLLECTIONS.map((collection) => ({
    updateOne: {
      filter: { key: collection.key },
      update: { $setOnInsert: { ...collection, isActive: true, showOnHome: true, updatedBy: userId } },
      upsert: true,
    },
  })));
  return result.upsertedCount || 0;
}

function parseList(value) {
  if (value === undefined || value === null || value === '') return [];
  if (Array.isArray(value)) return value.flatMap(parseList);
  if (typeof value === 'object') return value._id ? [String(value._id)] : (value.key ? [String(value.key)] : []);
  const text = String(value).trim();
  if (text.startsWith('[')) {
    try {
      return parseList(JSON.parse(text));
    } catch (_error) {
      return [];
    }
  }
  return text.split(',').map((entry) => entry.trim()).filter(Boolean);
}

// Accepts collection ids and/or keys (array, JSON string or comma list) and returns unique ids.
async function resolveCollectionIds(value) {
  const refs = [...new Set(parseList(value))];
  if (!refs.length) return [];

  const ids = refs.filter((ref) => mongoose.isValidObjectId(ref));
  const keys = refs.filter((ref) => !mongoose.isValidObjectId(ref)).map((ref) => ref.toLowerCase());
  const found = await ProductCollection.find({
    $or: [...(ids.length ? [{ _id: { $in: ids } }] : []), ...(keys.length ? [{ key: { $in: keys } }] : [])],
  }).select('_id key').lean();

  const knownIds = new Set(found.map((entry) => String(entry._id)));
  const knownKeys = new Set(found.map((entry) => entry.key));
  const missing = refs.filter((ref) => !knownIds.has(ref) && !knownKeys.has(ref.toLowerCase()));
  if (missing.length) throw new CollectionInputError(`Unknown collection: ${missing.join(', ')}`);

  return [...new Set(found.map((entry) => String(entry._id)))];
}

async function findCollectionByKeyOrId(ref, filter = {}) {
  const value = String(ref || '').trim();
  if (!value) return null;
  const match = mongoose.isValidObjectId(value) ? { _id: value } : { key: value.toLowerCase() };
  return ProductCollection.findOne({ ...match, ...filter }).lean();
}

const SORTERS = {
  newest: (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
  price_asc: (a, b) => a.price - b.price,
  price_desc: (a, b) => b.price - a.price,
  rating: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount,
};

function orderProducts(collection, products) {
  if (collection.sort !== 'manual') return [...products].sort(SORTERS[collection.sort] || SORTERS.newest);
  const position = new Map((collection.productOrder || []).map((id, index) => [String(id), index]));
  return [...products].sort((a, b) => {
    const pa = position.has(String(a._id)) ? position.get(String(a._id)) : Infinity;
    const pb = position.has(String(b._id)) ? position.get(String(b._id)) : Infinity;
    return pa - pb || SORTERS.newest(a, b);
  });
}

// Active, purchasable products of a collection in its configured order, as storefront summaries.
async function resolveCollectionProducts(collection, limit = collection.homeLimit || 12) {
  const products = await Product.find({ status: 'ACTIVE', collections: collection._id })
    .populate('brand', 'name slug')
    .populate('categories', 'name slug')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean();
  const summaries = (await summarizeProducts(products)).filter((product) => product.defaultVariantId);
  return orderProducts(collection, summaries).slice(0, Math.min(Math.max(Number(limit) || 12, 1), 50));
}

module.exports = {
  DEFAULT_COLLECTIONS,
  KEY_PATTERN,
  CollectionInputError,
  toCollectionKey,
  ensureDefaultCollections,
  resolveCollectionIds,
  findCollectionByKeyOrId,
  orderProducts,
  resolveCollectionProducts,
};
