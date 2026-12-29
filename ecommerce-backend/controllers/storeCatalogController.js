const mongoose = require('mongoose');

const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const InventoryBalance = require('../models/InventoryBalance');
const Category = require('../models/Category');
const Brand = require('../models/Brand');
const ProductReview = require('../models/ProductReview');
// Registered so variant attribute/option populate() works regardless of route load order.
require('../models/ProductAttribute');
require('../models/ProductAttributeOption');
const { summarizeProducts } = require('../services/storeProductService');
const { effectiveVariantPricing } = require('../services/variantPricing');
const { findCollectionByKeyOrId, orderProducts } = require('../services/productCollectionService');
const { refreshProductRating, ratingDistribution, hasPurchased } = require('../services/productReviewService');

const LOW_STOCK_THRESHOLD = 5;

function getStockLevelStatus(quantity) {
  const numericQuantity = Number(quantity || 0);
  if (numericQuantity <= 0) return 'OUT_OF_STOCK';
  if (numericQuantity <= LOW_STOCK_THRESHOLD) return 'LOW_STOCK';
  return 'IN_STOCK';
}

function parseNumericQuery(value, fallback = null) {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

const escapeRegex = (value) => String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const isTruthy = (value) => ['1', 'true', 'yes'].includes(String(value || '').toLowerCase());

// Accepts an ObjectId or a slug; returns the matching active document id (or undefined when nothing matches).
async function resolveRefId(Model, value) {
  const raw = String(value || '').trim();
  if (!raw) return null;
  if (mongoose.isValidObjectId(raw)) return raw;
  const doc = await Model.findOne({ slug: raw.toLowerCase(), status: 'ACTIVE' }).select('_id').lean();
  return doc ? String(doc._id) : undefined;
}

async function stockByVariantIds(variantIds) {
  const balances = variantIds.length
    ? await InventoryBalance.find({ variant: { $in: variantIds }, status: 'ACTIVE', isBlocked: false }).lean()
    : [];
  const stock = new Map();
  for (const balance of balances) {
    const key = String(balance.variant);
    stock.set(key, (stock.get(key) || 0) + Number(balance.availableQuantity || 0));
  }
  return stock;
}

const toCompareAt = (variant) => (variant && variant.compareAtPrice !== null && variant.compareAtPrice !== undefined
  ? Number(variant.compareAtPrice)
  : null);

function discountPercent(product) {
  if (!product.compareAtPrice || product.compareAtPrice <= product.price) return 0;
  return product.discountPercentage ?? Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100);
}

const SORTERS = {
  price_asc: (a, b) => a.price - b.price,
  price_desc: (a, b) => b.price - a.price,
  name_asc: (a, b) => String(a.name || '').localeCompare(String(b.name || '')),
  name_desc: (a, b) => String(b.name || '').localeCompare(String(a.name || '')),
  rating: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount,
  popular: (a, b) => b.reviewCount - a.reviewCount || b.rating - a.rating,
  discount: (a, b) => discountPercent(b) - discountPercent(a),
  featured: (a, b) => Number(b.isFeatured) - Number(a.isFeatured) || new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
  newest: (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0),
};

function summarizeVariant(variant, freeDelivery) {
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
  };
}

async function listStoreProducts(req, res) {
  try {
    const {
      category,
      brand,
      search = '',
      sort = 'newest',
      page = 1,
      limit = 20,
      minPrice,
      maxPrice,
      stockStatus,
      attribute,
      ids,
      exclude,
      freeDelivery,
      expressDelivery,
      onSale,
      inStock,
      featured,
      minRating,
      minDiscount,
      collection,
      includeCategoryPreviews,
    } = req.query;

    const emptyResponse = (safePage, safeLimit) => res.status(200).json({
      count: 0, total: 0, page: safePage, limit: safeLimit, totalPages: 0, products: [],
      facets: { brands: [], price: { min: 0, max: 0 } },
      ...(isTruthy(includeCategoryPreviews) ? { categoryPreviews: [] } : {}),
    });

    const parsedLimit = Number(limit);
    const safeLimit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 20;
    const parsedPage = Number(page);
    const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? Math.floor(parsedPage) : 1;

    const productFilter = { status: 'ACTIVE' };

    if (category) {
      const categoryId = await resolveRefId(Category, category);
      if (categoryId === undefined) return emptyResponse(safePage, safeLimit);
      if (categoryId) productFilter.categories = categoryId;
    }

    let collectionDoc = null;
    if (collection) {
      collectionDoc = await findCollectionByKeyOrId(collection, { isActive: true });
      if (!collectionDoc) return emptyResponse(safePage, safeLimit);
      productFilter.collections = collectionDoc._id;
    }

    // Brand filter applies after facets are computed so the brand list stays usable while one is selected.
    let brandIds = [];
    if (brand) {
      const resolved = await Promise.all(String(brand).split(',').map((value) => resolveRefId(Brand, value)));
      brandIds = resolved.filter(Boolean);
      if (!brandIds.length) return emptyResponse(safePage, safeLimit);
    }

    const normalizedSearch = String(search || '').trim().slice(0, 100);
    if (normalizedSearch) {
      const pattern = { $regex: escapeRegex(normalizedSearch), $options: 'i' };
      const categoryIds = await Category.distinct('_id', { status: 'ACTIVE', name: pattern });
      productFilter.$or = [
        { name: pattern },
        { shortDescription: pattern },
        { description: pattern },
        { 'seo.keywords': pattern },
        ...(categoryIds.length ? [{ categories: { $in: categoryIds } }] : []),
      ];
    }

    if (attribute && mongoose.isValidObjectId(attribute)) {
      productFilter['attributes.attribute'] = attribute;
    }

    const idList = String(ids || '').split(',').map((id) => id.trim()).filter((id) => mongoose.isValidObjectId(id));
    if (ids !== undefined) {
      if (!idList.length) return emptyResponse(safePage, safeLimit);
      productFilter._id = { $in: idList };
    }

    if (exclude && mongoose.isValidObjectId(exclude)) {
      productFilter._id = { ...(productFilter._id || {}), $ne: exclude };
    }

    if (isTruthy(freeDelivery)) productFilter.freeDelivery = true;
    if (isTruthy(expressDelivery)) productFilter.deliveryType = 'EXPRESS';
    if (isTruthy(featured)) productFilter.isFeatured = true;

    const minRatingValue = parseNumericQuery(minRating, null);
    if (minRatingValue !== null) productFilter.ratingAverage = { $gte: minRatingValue };

    const products = await Product.find(productFilter)
      .populate('brand', 'name slug')
      .populate('categories', 'name slug status sortOrder')
      .sort({ createdAt: -1 })
      .lean();

    if (!products.length) return emptyResponse(safePage, safeLimit);

    const variants = await ProductVariant.find({
      product: { $in: products.map((product) => product._id) },
      status: 'ACTIVE',
    }).lean();

    const variantByProduct = new Map();
    for (const raw of variants) {
      const variant = effectiveVariantPricing(raw);
      const productKey = String(variant.product);
      if (!variantByProduct.has(productKey)) variantByProduct.set(productKey, []);
      variantByProduct.get(productKey).push(variant);
    }

    const stockByVariant = await stockByVariantIds(variants.map((variant) => variant._id));

    const saleOnly = isTruthy(onSale);
    const minDiscountValue = parseNumericQuery(minDiscount, 0);
    const mappedProducts = products.map((product) => {
      const productVariants = variantByProduct.get(String(product._id)) || [];
      const sortedVariants = [...productVariants].sort((a, b) => Number(a.sellingPrice || 0) - Number(b.sellingPrice || 0));
      const matchingSale = (saleOnly || minDiscountValue > 0) && sortedVariants.find((variant) => {
        const previous = Number(variant.compareAtPrice || 0);
        const current = Number(variant.sellingPrice || 0);
        return previous > current && (variant.discountPercentage ?? Math.round((1 - current / previous) * 100)) >= minDiscountValue;
      });
      const defaultVariant = matchingSale || sortedVariants[0] || null;
      const variantSummaries = sortedVariants.map((variant) => summarizeVariant(variant, product.freeDelivery === true));
      const totalAvailable = productVariants.reduce(
        (sum, variant) => sum + Number(stockByVariant.get(String(variant._id)) || 0),
        0,
      );
      const compareAtPrice = toCompareAt(defaultVariant);

      return {
        _id: product._id,
        name: product.name,
        slug: product.slug,
        deliveryType: product.deliveryType ?? 'NORMAL',
        shortDescription: product.shortDescription,
        description: product.description,
        brand: product.brand,
        categories: product.categories,
        images: product.images?.length ? product.images : defaultVariant?.images || [],
        freeDelivery: product.freeDelivery === true,
        discountPercentage: defaultVariant?.discountPercentage ?? null,
        saleStartsAt: defaultVariant?.saleStartsAt ?? null,
        saleEndsAt: defaultVariant?.saleEndsAt ?? null,
        price: defaultVariant ? Number(defaultVariant.sellingPrice || 0) : 0,
        compareAtPrice,
        defaultVariantId: defaultVariant?._id || null,
        variantCount: productVariants.length,
        variants: variantSummaries,
        defaultVariant: defaultVariant ? {
          _id: defaultVariant._id,
          sku: defaultVariant.sku,
          name: defaultVariant.name,
          sellingPrice: Number(defaultVariant.sellingPrice || 0),
          freeDelivery: product.freeDelivery === true,
          compareAtPrice,
          attributes: defaultVariant.attributes || [],
          images: defaultVariant.images || [],
        } : null,
        isFeatured: Boolean(product.isFeatured),
        rating: Number(product.ratingAverage || 0),
        reviewCount: Number(product.ratingCount || 0),
        stockSummary: { totalAvailable, status: getStockLevelStatus(totalAvailable) },
        createdAt: product.createdAt,
      };
    }).filter((product) => product.defaultVariantId);

    const minPriceValue = parseNumericQuery(minPrice, null);
    const maxPriceValue = parseNumericQuery(maxPrice, null);
    const inStockOnly = isTruthy(inStock);

    const matchesNonBrandFilters = (product) => {
      if (minPriceValue !== null && product.price < minPriceValue) return false;
      if (maxPriceValue !== null && product.price > maxPriceValue) return false;
      if (stockStatus && product.stockSummary.status !== stockStatus) return false;
      if (inStockOnly && product.stockSummary.status === 'OUT_OF_STOCK') return false;
      if (saleOnly || minDiscountValue > 0) {
        const discount = discountPercent(product);
        if (!discount || discount < minDiscountValue) return false;
      }
      return true;
    };

    // Facets describe the result set before the price/brand filters so shoppers can widen them again.
    const brandCounts = new Map();
    let priceFloor = Infinity;
    let priceCeiling = 0;
    for (const product of mappedProducts) {
      priceFloor = Math.min(priceFloor, product.price);
      priceCeiling = Math.max(priceCeiling, product.price);
      if (!product.brand?._id) continue;
      const key = String(product.brand._id);
      const entry = brandCounts.get(key) || { _id: product.brand._id, name: product.brand.name, slug: product.brand.slug, count: 0 };
      entry.count += 1;
      brandCounts.set(key, entry);
    }

    const filteredProducts = mappedProducts.filter((product) => matchesNonBrandFilters(product)
      && (!brandIds.length || brandIds.includes(String(product.brand?._id || ''))));

    let sortedProducts;
    const sortKey = String(sort || 'newest').toLowerCase();
    if (idList.length && !req.query.sort) {
      const order = new Map(idList.map((id, index) => [id, index]));
      sortedProducts = [...filteredProducts].sort((a, b) => order.get(String(a._id)) - order.get(String(b._id)));
    } else if (collectionDoc && sortKey === 'collection') {
      sortedProducts = orderProducts(collectionDoc, filteredProducts);
    } else {
      const sorter = SORTERS[sortKey] || SORTERS.newest;
      sortedProducts = [...filteredProducts].sort(sorter);
    }

    const total = sortedProducts.length;
    const totalPages = total > 0 ? Math.ceil(total / safeLimit) : 0;
    const skip = (safePage - 1) * safeLimit;
    const paginatedProducts = sortedProducts.slice(skip, skip + safeLimit);

    let categoryPreviews;
    if (isTruthy(includeCategoryPreviews)) {
      const categories = new Map();
      for (const product of sortedProducts) {
        for (const category of product.categories || []) {
          if (!category || category.status !== 'ACTIVE' || !category.slug) continue;
          const key = String(category._id);
          if (!categories.has(key)) {
            categories.set(key, {
              _id: category._id, name: category.name, slug: category.slug,
              sortOrder: category.sortOrder || 0, products: [],
            });
          }
          const preview = categories.get(key);
          if (preview.products.length < 4) {
            preview.products.push({
              _id: product._id,
              name: product.name,
              slug: product.slug,
              deliveryType: product.deliveryType,
              images: product.images,
              price: product.price,
              discountPercentage: product.discountPercentage,
              freeDelivery: product.freeDelivery,
              compareAtPrice: product.compareAtPrice,
              defaultVariantId: product.defaultVariantId,
              variantCount: product.variantCount,
              variants: product.variants,
              isFeatured: product.isFeatured,
              rating: product.rating,
              reviewCount: product.reviewCount,
              shortDescription: product.shortDescription,
              brand: product.brand,
              stockSummary: product.stockSummary,
              createdAt: product.createdAt,
            });
          }
        }
      }
      categoryPreviews = [...categories.values()]
        .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
        .map(({ sortOrder, ...category }) => category);
    }

    return res.status(200).json({
      count: paginatedProducts.length,
      total,
      page: safePage,
      limit: safeLimit,
      totalPages,
      products: paginatedProducts,
      facets: {
        brands: [...brandCounts.values()].sort((a, b) => b.count - a.count),
        price: { min: Number.isFinite(priceFloor) ? priceFloor : 0, max: priceCeiling },
      },
      ...(categoryPreviews ? { categoryPreviews } : {}),
    });
  } catch (error) {
    console.error('List store products error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

function mapVariantAttributes(variant) {
  return (variant.attributes || []).map((entry) => {
    const attribute = entry.attribute && typeof entry.attribute === 'object' ? entry.attribute : null;
    const option = entry.option && typeof entry.option === 'object' ? entry.option : null;
    const label = option?.label || entry.displayValue || (entry.value !== undefined && entry.value !== null ? String(entry.value) : '');
    return {
      attributeId: String(attribute?._id || entry.attribute || ''),
      attributeName: attribute?.name || 'Option',
      optionId: option?._id ? String(option._id) : null,
      value: option?.value ?? entry.value ?? label,
      label,
      sortOrder: Number(option?.sortOrder || 0),
    };
  }).filter((entry) => entry.attributeId && entry.label);
}

// Groups variant attribute values into selectable option rows, e.g. Size: [50ml, 100ml].
function buildVariantOptions(variants) {
  const groups = new Map();
  for (const variant of variants) {
    for (const entry of variant.options) {
      if (!groups.has(entry.attributeId)) {
        groups.set(entry.attributeId, { attributeId: entry.attributeId, name: entry.attributeName, values: new Map() });
      }
      const group = groups.get(entry.attributeId);
      if (!group.values.has(entry.label)) group.values.set(entry.label, { label: entry.label, sortOrder: entry.sortOrder });
    }
  }
  return [...groups.values()].map((group) => ({
    attributeId: group.attributeId,
    name: group.name,
    values: [...group.values.values()].sort((a, b) => a.sortOrder - b.sortOrder).map((value) => value.label),
  }));
}

async function loadProductVariants(productId, freeDelivery) {
  const variants = await ProductVariant.find({ product: productId, status: 'ACTIVE' })
    .populate('attributes.attribute', 'name slug type unit')
    .populate('attributes.option', 'label value sortOrder')
    .lean();
  const stock = await stockByVariantIds(variants.map((variant) => variant._id));

  return variants
    .map((raw) => {
      const variant = effectiveVariantPricing(raw);
      const totalAvailable = Number(stock.get(String(variant._id)) || 0);
      return {
        _id: variant._id,
        sku: variant.sku,
        name: variant.name,
        attributes: (variant.attributes || []).map((entry) => ({
          attribute: entry.attribute?._id || entry.attribute,
          option: entry.option?._id || entry.option || null,
          value: entry.value,
          displayValue: entry.displayValue,
        })),
        options: mapVariantAttributes(variant),
        images: variant.images || [],
        sellingPrice: Number(variant.sellingPrice || 0),

        discountPercentage: variant.discountPercentage ?? null,
        saleStartsAt: variant.saleStartsAt ?? null,
        saleEndsAt: variant.saleEndsAt ?? null,
        freeDelivery,
        compareAtPrice: toCompareAt(variant),
        stockSummary: { totalAvailable, status: getStockLevelStatus(totalAvailable) },
      };
    })
    .sort((a, b) => a.sellingPrice - b.sellingPrice || String(a._id).localeCompare(String(b._id)));
}

function activeProductLookup(slugOrId) {
  const raw = String(slugOrId || '').trim();
  if (!raw) return { status: 'ACTIVE', slug: '' };
  const slug = raw.split(/[?#]/, 1)[0].split('&', 1)[0].trim().toLowerCase();
  if (!slug) return { status: 'ACTIVE', slug: '' };
  return mongoose.isValidObjectId(slug)
    ? { status: 'ACTIVE', $or: [{ _id: slug }, { slug }] }
    : { status: 'ACTIVE', slug };
}

function applyProductQueryOptions(query, options = {}) {
  const populated = (options.populate || []).reduce((current, entry) => current.populate(entry), query);
  return options.lean ? populated.lean() : populated;
}

async function findActiveProductBySlug(slugOrId, options = {}) {
  const raw = String(slugOrId || '').trim();
  const key = raw.split(/[?#]/, 1)[0].split('&', 1)[0].trim().toLowerCase();
  if (!key) return null;

  const exact = await applyProductQueryOptions(Product.findOne(activeProductLookup(key)), options);
  if (exact || mongoose.isValidObjectId(key)) return exact;

  const fallbackRegex = new RegExp(`^${escapeRegex(key)}(?:-[0-9]+)?$`, 'i');
  return applyProductQueryOptions(
    Product.findOne({ status: 'ACTIVE', slug: fallbackRegex }).sort({ createdAt: -1 }),
    options,
  );
}

async function getStoreProductBySlug(req, res) {
  try {
    const product = await findActiveProductBySlug(req.params.slug, {
      lean: true,
      populate: [
        { path: 'brand', select: 'name slug' },
        { path: 'categories', select: 'name slug' },
        { path: 'attributes.attribute', select: 'name slug type unit options' },
      ],
    });

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const variants = await loadProductVariants(product._id, product.freeDelivery === true);
    const totalAvailable = variants.reduce((sum, variant) => sum + variant.stockSummary.totalAvailable, 0);

    return res.status(200).json({
      product: {
        _id: product._id,
        name: product.name,
        slug: product.slug,
        deliveryType: product.deliveryType ?? 'NORMAL',
        shortDescription: product.shortDescription,
        description: product.description,
        freeDelivery: product.freeDelivery === true,
        images: product.images?.length ? product.images : variants[0]?.images || [],
        brand: product.brand,
        categories: product.categories,
        attributes: (product.attributes || []).map((entry) => ({
          attribute: entry.attribute,
          name: entry.attribute?.name || '',
          value: entry.value,
          displayValue: entry.displayValue || (Array.isArray(entry.value) ? entry.value.join(', ') : String(entry.value ?? '')),
        })),
        isFeatured: Boolean(product.isFeatured),
        rating: Number(product.ratingAverage || 0),
        reviewCount: Number(product.ratingCount || 0),
        paymentMethods: product.paymentMethods || [],
        seo: product.seo || {},
        stockSummary: { totalAvailable, status: getStockLevelStatus(totalAvailable) },
        createdAt: product.createdAt,
      },
      variants,
      variantOptions: buildVariantOptions(variants),
    });
  } catch (error) {
    console.error('Get store product by slug error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function listStoreProductVariants(req, res) {
  try {
    const { productId } = req.params;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ message: 'Product ID must be valid' });
    }

    const product = await Product.findOne({ _id: productId, status: 'ACTIVE' }).lean();
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const variants = await loadProductVariants(productId, product.freeDelivery === true);
    return res.status(200).json({ count: variants.length, variants });
  } catch (error) {
    console.error('List store variants error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

// "Customers also viewed": products sharing a category, topped up with the newest products.
async function listRelatedProducts(req, res) {
  try {
    const product = await findActiveProductBySlug(req.params.slug);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 24);
    const populate = (query) => query.populate('brand', 'name slug').populate('categories', 'name slug');

    const sameCategory = product.categories?.length
      ? await populate(Product.find({ status: 'ACTIVE', _id: { $ne: product._id }, categories: { $in: product.categories } })
        .sort({ ratingCount: -1, createdAt: -1 })
        .limit(limit)).lean()
      : [];

    let related = sameCategory;
    if (related.length < limit) {
      const excluded = [product._id, ...related.map((entry) => entry._id)];
      const filler = await populate(Product.find({ status: 'ACTIVE', _id: { $nin: excluded } })
        .sort({ createdAt: -1 })
        .limit(limit - related.length)).lean();
      related = [...related, ...filler];
    }

    const products = (await summarizeProducts(related)).filter((entry) => entry.defaultVariantId);
    return res.status(200).json({ count: products.length, products });
  } catch (error) {
    console.error('List related products error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

const REVIEW_SORTS = {
  newest: { createdAt: -1 },
  highest: { rating: -1, createdAt: -1 },
  lowest: { rating: 1, createdAt: -1 },
};

const publicReview = (review) => ({
  _id: review._id,
  authorName: review.authorName,
  rating: review.rating,
  title: review.title,
  comment: review.comment,
  isVerifiedPurchase: Boolean(review.isVerifiedPurchase),
  createdAt: review.createdAt,
  updatedAt: review.updatedAt,
});

async function listProductReviews(req, res) {
  try {
    const product = await findActiveProductBySlug(req.params.slug);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const limit = Math.min(Math.max(Number(req.query.limit) || 10, 1), 50);
    const page = Math.max(Math.floor(Number(req.query.page) || 1), 1);
    const sort = REVIEW_SORTS[String(req.query.sort || 'newest')] || REVIEW_SORTS.newest;
    const filter = { product: product._id, status: 'PUBLISHED' };
    const rating = Number(req.query.rating);
    if (Number.isInteger(rating) && rating >= 1 && rating <= 5) filter.rating = rating;

    const [reviews, total, distribution, myReview, canReview] = await Promise.all([
      ProductReview.find(filter).sort(sort).skip((page - 1) * limit).limit(limit).lean(),
      ProductReview.countDocuments(filter),
      ratingDistribution(product._id),
      req.customer ? ProductReview.findOne({ product: product._id, customer: req.customer._id }).lean() : null,
      req.customer ? hasPurchased(req.customer, product._id) : false,
    ]);

    return res.status(200).json({
      summary: {
        average: Number(product.ratingAverage || 0),
        count: Number(product.ratingCount || 0),
        distribution,
      },
      reviews: reviews.map(publicReview),
      total,
      page,
      totalPages: Math.ceil(total / limit),
      myReview: myReview ? publicReview(myReview) : null,
      verifiedBuyer: Boolean(canReview),
    });
  } catch (error) {
    console.error('List product reviews error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function upsertProductReview(req, res) {
  try {
    const product = await findActiveProductBySlug(req.params.slug);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const rating = Math.round(Number(req.body?.rating));
    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be between 1 and 5' });
    }
    const title = String(req.body?.title || '').trim().slice(0, 120);
    const comment = String(req.body?.comment || '').trim().slice(0, 2000);
    if (comment.length < 3) {
      return res.status(400).json({ message: 'Please write a few words about the product' });
    }

    const customer = req.customer;
    const authorName = `${customer.firstName || ''} ${(customer.lastName || '').charAt(0)}`.trim()
      || String(customer.email || '').split('@')[0]
      || 'Customer';
    const isVerifiedPurchase = await hasPurchased(customer, product._id);

    const review = await ProductReview.findOneAndUpdate(
      { product: product._id, customer: customer._id },
      { $set: { rating, title, comment, authorName, isVerifiedPurchase, status: 'PUBLISHED' } },
      { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true },
    ).lean();

    const summary = await refreshProductRating(product._id);
    return res.status(200).json({ message: 'Thanks for your review!', review: publicReview(review), summary });
  } catch (error) {
    console.error('Upsert product review error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function deleteMyProductReview(req, res) {
  try {
    const product = await findActiveProductBySlug(req.params.slug);
    if (!product) return res.status(404).json({ message: 'Product not found' });

    const deleted = await ProductReview.findOneAndDelete({ product: product._id, customer: req.customer._id });
    if (!deleted) return res.status(404).json({ message: 'Review not found' });

    const summary = await refreshProductRating(product._id);
    return res.status(200).json({ message: 'Review removed', summary });
  } catch (error) {
    console.error('Delete product review error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  listStoreProducts,
  getStoreProductBySlug,
  listStoreProductVariants,
  listRelatedProducts,
  listProductReviews,
  upsertProductReview,
  deleteMyProductReview,
};
