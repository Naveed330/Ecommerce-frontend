const mongoose = require('mongoose');

const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const InventoryBalance = require('../models/InventoryBalance');
const { effectiveVariantPricing } = require('./variantPricing');
// Registered here so populate('brand' | 'categories') works regardless of route load order.
require('../models/Brand');
require('../models/Category');

function getStockLevelStatus(quantity) {
  const numericQuantity = Number(quantity || 0);
  if (numericQuantity <= 0) return 'OUT_OF_STOCK';
  if (numericQuantity <= 5) return 'LOW_STOCK';
  return 'IN_STOCK';
}

function summarizeVariant(variant, freeDelivery, totalAvailable = 0) {
  const compareAtPrice = variant.compareAtPrice !== null && variant.compareAtPrice !== undefined
    ? Number(variant.compareAtPrice)
    : null;
  return {
    _id: variant._id,
    name: variant.name,
    images: variant.images || [],
    sellingPrice: Number(variant.sellingPrice || 0),
    discountPercentage: variant.discountPercentage ?? null,
    saleStartsAt: variant.saleStartsAt ?? null,
    saleEndsAt: variant.saleEndsAt ?? null,
    freeDelivery,
    compareAtPrice,
    stockSummary: { totalAvailable, status: getStockLevelStatus(totalAvailable) },
  };
}

// A product can have a discounted variant even when its cheapest variant is regular price.
function saleSummary(product) {
  const now = Date.now();
  const saleVariant = (product.variants || [])
    .map((variant) => effectiveVariantPricing(variant, now))
    .filter((variant) => variant.compareAtPrice !== null && variant.compareAtPrice > variant.sellingPrice)
    .sort((a, b) => a.sellingPrice - b.sellingPrice)[0];
  if (!saleVariant) return null;
  return {
    ...product,
    price: saleVariant.sellingPrice,
    compareAtPrice: saleVariant.compareAtPrice,
    discountPercentage: saleVariant.discountPercentage ?? Math.round((1 - saleVariant.sellingPrice / saleVariant.compareAtPrice) * 100),
    saleStartsAt: saleVariant.saleStartsAt,
    saleEndsAt: saleVariant.saleEndsAt,
    defaultVariantId: saleVariant._id,
  };
}

// Produces the same storefront product shape as GET /api/store/products.
async function summarizeProducts(products) {
  if (!products.length) return [];

  const productIds = products.map((product) => product._id);
  const variants = await ProductVariant.find({
    product: { $in: productIds },
    status: 'ACTIVE',
  }).lean();

  const variantsByProduct = new Map();
  for (const raw of variants) {
    const variant = effectiveVariantPricing(raw);
    const key = String(variant.product);
    if (!variantsByProduct.has(key)) variantsByProduct.set(key, []);
    variantsByProduct.get(key).push(variant);
  }

  const balances = await InventoryBalance.find({
    variant: { $in: variants.map((variant) => variant._id) },
    status: 'ACTIVE',
    isBlocked: false,
  }).lean();

  const stockByVariant = new Map();
  for (const balance of balances) {
    const key = String(balance.variant);
    stockByVariant.set(key, (stockByVariant.get(key) || 0) + Number(balance.availableQuantity || 0));
  }

  return products.map((product) => {
    const productVariants = variantsByProduct.get(String(product._id)) || [];
    const sortedVariants = [...productVariants]
      .sort((a, b) => Number(a.sellingPrice || 0) - Number(b.sellingPrice || 0)
        || String(a._id).localeCompare(String(b._id)));
    const defaultVariant = sortedVariants.find((variant) => (stockByVariant.get(String(variant._id)) || 0) > 0)
      || sortedVariants[0] || null;
    const totalAvailable = productVariants.reduce(
      (sum, variant) => sum + Number(stockByVariant.get(String(variant._id)) || 0),
      0,
    );
    const price = defaultVariant ? Number(defaultVariant.sellingPrice || 0) : 0;
    const compareAtPrice = defaultVariant
      && defaultVariant.compareAtPrice !== null
      && defaultVariant.compareAtPrice !== undefined
      ? Number(defaultVariant.compareAtPrice)
      : null;
    const variantImages = defaultVariant?.images || [];

    return {
      _id: product._id,
      name: product.name,
      slug: product.slug,
      deliveryType: product.deliveryType ?? 'NORMAL',
      shortDescription: product.shortDescription,
      brand: product.brand,
      categories: product.categories,
      images: product.images?.length ? product.images : variantImages,
      price,
      discountPercentage: defaultVariant?.discountPercentage ?? null,
      saleStartsAt: defaultVariant?.saleStartsAt ?? null,
      saleEndsAt: defaultVariant?.saleEndsAt ?? null,
      freeDelivery: product.freeDelivery === true,
      compareAtPrice,
      defaultVariantId: defaultVariant?._id || null,
      variantCount: productVariants.length,
      variants: sortedVariants.map((variant) => summarizeVariant(
        variant, product.freeDelivery === true, Number(stockByVariant.get(String(variant._id)) || 0),
      )),
      isFeatured: Boolean(product.isFeatured),
      rating: Number(product.ratingAverage || 0),
      reviewCount: Number(product.ratingCount || 0),
      stockSummary: {
        totalAvailable,
        status: getStockLevelStatus(totalAvailable),
      },
      createdAt: product.createdAt,
    };
  });
}

function toObjectIds(ids) {
  return (ids || [])
    .map((id) => String(id?._id || id))
    .filter((id) => mongoose.isValidObjectId(id));
}

// Resolves a landing-section productSource ({ mode, category, brand, products, limit })
// into storefront product summaries.
async function resolveProductSource(source = {}) {
  const mode = source.mode || 'NEWEST';
  const limit = Math.min(Math.max(Number(source.limit) || 10, 1), 50);
  const baseFilter = { status: 'ACTIVE' };
  const populate = (query) => query
    .populate('brand', 'name slug')
    .populate('categories', 'name slug');

  if (mode === 'MANUAL') {
    const ids = toObjectIds(source.products);
    if (!ids.length) return [];
    const products = await populate(Product.find({ ...baseFilter, _id: { $in: ids } })).lean();
    const order = new Map(ids.map((id, index) => [id, index]));
    products.sort((a, b) => order.get(String(a._id)) - order.get(String(b._id)));
    return summarizeProducts(products.slice(0, limit));
  }

  const filter = { ...baseFilter };
  if (mode === 'COLLECTION') {
    const collectionId = String(source.productCollection?._id || source.productCollection || '');
    if (!mongoose.isValidObjectId(collectionId)) return [];
    // Lazy require: productCollectionService depends on this module.
    const ProductCollection = require('../models/ProductCollection');
    const { resolveCollectionProducts } = require('./productCollectionService');
    const collection = await ProductCollection.findOne({ _id: collectionId, isActive: true }).lean();
    return collection ? resolveCollectionProducts(collection, limit) : [];
  }
  if (mode === 'FEATURED') filter.isFeatured = true;
  if (mode === 'CATEGORY') {
    const categoryId = String(source.category?._id || source.category || '');
    if (!mongoose.isValidObjectId(categoryId)) return [];
    filter.categories = categoryId;
  }
  if (mode === 'BRAND') {
    const brandId = String(source.brand?._id || source.brand || '');
    if (!mongoose.isValidObjectId(brandId)) return [];
    filter.brand = brandId;
  }

  if (mode === 'ON_SALE') {
    const now = new Date();
    const saleProductIds = await ProductVariant.distinct('product', {
      status: 'ACTIVE', compareAtPrice: { $ne: null },
      $expr: { $and: [
        { $gt: ['$compareAtPrice', '$sellingPrice'] },
        { $lte: [{ $ifNull: ['$saleStartsAt', new Date(0)] }, now] },
        { $gt: [{ $ifNull: ['$saleEndsAt', new Date('9999-12-31')] }, now] },
      ] },
    });
    const products = await populate(Product.find({ ...filter, _id: { $in: saleProductIds } })
      .sort({ createdAt: -1 }).limit(limit)).lean();
    return (await summarizeProducts(products)).map(saleSummary).filter(Boolean);
  }

  const products = await populate(Product.find(filter).sort({ createdAt: -1 }).limit(limit)).lean();
  return summarizeProducts(products);
}

module.exports = {
  summarizeProducts,
  resolveProductSource,
  saleSummary,
};
