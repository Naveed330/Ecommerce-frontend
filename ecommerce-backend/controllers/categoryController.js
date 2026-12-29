const mongoose = require('mongoose');

const Category = require('../models/Category');
const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const InventoryBalance = require('../models/InventoryBalance');
const { uploadFile, deleteFile } = require('../services/fileUploadService');

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
}

async function validateParentCategory(parentId) {
  if (!parentId) return true;
  if (!mongoose.isValidObjectId(parentId)) return false;
  return Boolean(await Category.exists({ _id: parentId, status: { $ne: 'DELETED' } }));
}

async function listCategories(_req, res) {
  try {
    const categories = await Category.find({ status: { $ne: 'DELETED' } })
      .populate('parent', 'name slug')
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    return res.status(200).json({
      count: categories.length,
      categories,
    });
  } catch (error) {
    console.error('List categories error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function listPublicCategories(_req, res) {
  try {
    const categories = await Category.find({ status: 'ACTIVE' })
      .populate('parent', 'name slug')
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    return res.status(200).json({
      count: categories.length,
      categories,
    });
  } catch (error) {
    console.error('List public categories error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

function getDefaultVariant(variants = []) {
  if (!variants.length) return null;
  const sortedByPrice = [...variants].sort((a, b) => Number(a.sellingPrice || 0) - Number(b.sellingPrice || 0));
  return variants.find((variant) => variant.status === 'ACTIVE') || sortedByPrice[0] || variants[0];
}

function buildPublicProductPayload(product, variantMap, balanceMap) {
  const productVariantList = variantMap.get(String(product._id)) || [];
  const defaultVariant = getDefaultVariant(productVariantList);

  const warehouseStock = (defaultVariant ? (balanceMap.get(`${String(product._id)}:${String(defaultVariant._id)}`) || []) : [])
    .map((balance) => ({
      warehouseId: balance.warehouse?._id || balance.warehouse,
      warehouseName: balance.warehouse?.name || 'Warehouse',
      warehouseCode: balance.warehouse?.code || '',
      quantity: Number(balance.quantity || 0),
      availableQuantity: Number(balance.availableQuantity || 0),
      reservedQuantity: Number(balance.reservedQuantity || 0),
      status: balance.status || 'ACTIVE',
      inStock: Number(balance.availableQuantity || 0) > 0,
    }));

  const totalStock = warehouseStock.reduce((sum, item) => sum + Number(item.availableQuantity || 0), 0);
  const price = defaultVariant ? Number(defaultVariant.sellingPrice || 0) : 0;
  const compareAtPrice = defaultVariant && defaultVariant.compareAtPrice !== null && defaultVariant.compareAtPrice !== undefined
    ? Number(defaultVariant.compareAtPrice)
    : null;

  return {
    _id: product._id,
    name: product.name,
    slug: product.slug,
    shortDescription: product.shortDescription,
    description: product.description,
    images: product.images || [],
    brand: product.brand,
    categories: product.categories,
    status: product.status,
    isFeatured: product.isFeatured,
    createdAt: product.createdAt,
    price,
    compareAtPrice,
    defaultVariant: defaultVariant ? {
      _id: defaultVariant._id,
      sku: defaultVariant.sku,
      name: defaultVariant.name,
      sellingPrice: price,
      compareAtPrice,
      images: defaultVariant.images || [],
      status: defaultVariant.status,
      attributes: defaultVariant.attributes || [],
    } : null,
    warehouseStock,
    stockSummary: {
      totalAvailable: totalStock,
      status: totalStock > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK',
      warehousesCount: warehouseStock.length,
    },
  };
}

async function getPublicCategoryLanding(req, res) {
  try {
    const { slug } = req.params;
    const { limit = 12, page = 1, sort = 'newest', search = '', stockStatus } = req.query;

    if (!slug || !slug.trim()) {
      return res.status(400).json({ message: 'Category slug is required' });
    }

    const category = await Category.findOne({ slug: String(slug).trim().toLowerCase(), status: 'ACTIVE' }).lean();
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const filter = { status: 'ACTIVE', categories: category._id };
    const normalizedSearch = String(search || '').trim();
    if (normalizedSearch) {
      filter.$or = [
        { name: { $regex: normalizedSearch, $options: 'i' } },
        { description: { $regex: normalizedSearch, $options: 'i' } },
        { shortDescription: { $regex: normalizedSearch, $options: 'i' } },
      ];
    }

    const products = await Product.find(filter)
      .populate('brand', 'name slug')
      .populate('categories', 'name slug')
      .sort({ isFeatured: -1, createdAt: -1 })
      .lean();

    const productIds = products.map((product) => product._id);
    const variants = await ProductVariant.find({
      product: { $in: productIds },
      status: { $ne: 'DELETED' },
    }).lean();

    const variantMap = new Map();
    for (const variant of variants) {
      if (!variantMap.has(String(variant.product))) {
        variantMap.set(String(variant.product), []);
      }
      variantMap.get(String(variant.product)).push(variant);
    }

    const balances = await InventoryBalance.find({
      product: { $in: productIds },
      status: { $ne: 'DELETED' },
    }).populate('warehouse', 'name code').lean();

    const balanceMap = new Map();
    for (const balance of balances) {
      const key = `${String(balance.product)}:${String(balance.variant)}`;
      if (!balanceMap.has(key)) {
        balanceMap.set(key, []);
      }
      balanceMap.get(key).push(balance);
    }

    const mappedProducts = products.map((product) => buildPublicProductPayload(product, variantMap, balanceMap));
    const sortKey = String(sort).toLowerCase();
    const filteredProducts = mappedProducts.filter((product) => {
      if (!stockStatus) return true;
      if (stockStatus === 'IN_STOCK') return product.stockSummary.totalAvailable > 0;
      if (stockStatus === 'LOW_STOCK') return product.stockSummary.totalAvailable > 0 && product.stockSummary.totalAvailable <= 10;
      if (stockStatus === 'OUT_OF_STOCK') return product.stockSummary.totalAvailable <= 0;
      return true;
    });

    const sortedProducts = [...filteredProducts].sort((a, b) => {
      switch (sortKey) {
        case 'price_asc':
          return (a.price || 0) - (b.price || 0) || new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        case 'price_desc':
          return (b.price || 0) - (a.price || 0) || new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        case 'name_asc':
          return String(a.name || '').localeCompare(String(b.name || '')) || new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        case 'name_desc':
          return String(b.name || '').localeCompare(String(a.name || '')) || new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        case 'featured':
          return Number(b.isFeatured) - Number(a.isFeatured) || new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
        case 'newest':
        default:
          return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
      }
    });

    const parsedLimit = Number(limit);
    const safeLimit = Number.isFinite(parsedLimit) && parsedLimit > 0 ? Math.min(parsedLimit, 100) : 12;
    const parsedPage = Number(page);
    const safePage = Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1;
    const totalPages = Math.max(1, Math.ceil(sortedProducts.length / safeLimit));
    const skip = (safePage - 1) * safeLimit;
    const paginatedProducts = sortedProducts.slice(skip, skip + safeLimit);

    return res.status(200).json({
      category,
      count: paginatedProducts.length,
      total: sortedProducts.length,
      page: safePage,
      limit: safeLimit,
      totalPages,
      hasNextPage: safePage < totalPages,
      hasPrevPage: safePage > 1,
      products: paginatedProducts,
    });
  } catch (error) {
    console.error('Get public category landing error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function createCategory(req, res) {
  let uploadedImage = null;

  try {
    const { name, description = '', parent = null, status = 'ACTIVE', sortOrder = 0 } = req.body;
    const imageFile = req.file || null;

    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({ message: 'Category name is required' });
    }

    if (parent !== undefined && parent !== null && !(await validateParentCategory(parent))) {
      return res.status(400).json({ message: 'Parent category is invalid or inactive' });
    }

    if (status && !['ACTIVE', 'INACTIVE'].includes(status)) {
      return res.status(400).json({ message: 'Category status must be ACTIVE or INACTIVE' });
    }

    uploadedImage = await uploadFile(imageFile, 'categories/images');

    const category = await Category.create({
      name: name.trim(),
      slug: slugify(name),
      description: description?.trim?.() || '',
      parent: parent || null,
      imageUrl: uploadedImage?.url || null,
      imageKey: uploadedImage?.key || null,
      status,
      sortOrder: Number(sortOrder) || 0,
    });

    return res.status(201).json({
      message: 'Category created successfully',
      category,
    });
  } catch (error) {
    console.error('Create category error:', error);

    if (uploadedImage?.key) {
      await deleteFile(uploadedImage.key).catch(() => {});
    }

    if (error.code === 11000) {
      return res.status(409).json({ message: 'A category with this name already exists' });
    }

    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function getCategory(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Category ID must be valid' });
    }

    const category = await Category.findOne({ _id: id, status: { $ne: 'DELETED' } }).populate('parent', 'name slug').lean();
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    return res.status(200).json({ category });
  } catch (error) {
    console.error('Get category error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function updateCategory(req, res) {
  let uploadedImage = null;

  try {
    const { id } = req.params;
    const { name, description, parent, status, sortOrder } = req.body;
    const imageFile = req.file || null;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Category ID must be valid' });
    }

    const currentCategory = await Category.findById(id).select('imageKey status');
    if (!currentCategory || currentCategory.status === 'DELETED') {
      return res.status(404).json({ message: 'Category not found' });
    }

    if (name !== undefined && (typeof name !== 'string' || !name.trim())) {
      return res.status(400).json({ message: 'Category name must be a non-empty string' });
    }

    if (parent !== undefined && parent !== null && !(await validateParentCategory(parent))) {
      return res.status(400).json({ message: 'Parent category is invalid or inactive' });
    }

    if (status !== undefined && !['ACTIVE', 'INACTIVE'].includes(status)) {
      return res.status(400).json({ message: 'Category status must be ACTIVE or INACTIVE' });
    }

    const update = {};
    if (name !== undefined) {
      update.name = name.trim();
      update.slug = slugify(name);
    }
    if (description !== undefined) update.description = description?.trim?.() || '';
    if (parent !== undefined) update.parent = parent || null;
    if (status !== undefined) update.status = status;
    if (sortOrder !== undefined) update.sortOrder = Number(sortOrder) || 0;

    uploadedImage = await uploadFile(imageFile, 'categories/images');
    if (uploadedImage) {
      update.imageUrl = uploadedImage.url;
      update.imageKey = uploadedImage.key;
    }

    const category = await Category.findByIdAndUpdate(id, update, {
      returnDocument: 'after',
      runValidators: true,
    }).populate('parent', 'name slug').lean();

    if (uploadedImage && currentCategory.imageKey) {
      await deleteFile(currentCategory.imageKey).catch((cleanupError) => {
        console.error('Old category image cleanup error:', cleanupError);
      });
    }

    return res.status(200).json({
      message: 'Category updated successfully',
      category,
    });
  } catch (error) {
    console.error('Update category error:', error);

    if (uploadedImage?.key) {
      await deleteFile(uploadedImage.key).catch(() => {});
    }

    if (error.code === 11000) {
      return res.status(409).json({ message: 'A category with this name already exists' });
    }

    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function softDeleteCategory(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Category ID must be valid' });
    }

    const category = await Category.findById(id);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    if (category.status === 'DELETED') {
      return res.status(400).json({ message: 'Category is already deleted' });
    }

    category.status = 'DELETED';
    category.deletedAt = new Date();
    await category.save();

    return res.status(200).json({
      message: 'Category deleted successfully',
      category,
    });
  } catch (error) {
    console.error('Delete category error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  listCategories,
  listPublicCategories,
  getPublicCategoryLanding,
  createCategory,
  getCategory,
  updateCategory,
  softDeleteCategory,
};
