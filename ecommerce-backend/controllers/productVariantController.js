const { discountFields } = require('../services/variantPricing');
const mongoose = require('mongoose');

const Product = require('../models/Product');
const ProductVariant = require('../models/ProductVariant');
const ProductAttribute = require('../models/ProductAttribute');
const ProductAttributeOption = require('../models/ProductAttributeOption');
const Warehouse = require('../models/Warehouse');
const UserWarehouse = require('../models/UserWarehouse');
const inventoryService = require('../services/InventoryService');
const { uploadFile } = require('../services/fileUploadService');

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 180);
}

function parseJsonInput(value, fallback = []) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  if (typeof value === 'string') {
    try {
      return JSON.parse(value);
    } catch (_error) {
      return fallback;
    }
  }

  return value;
}

function normalizeUploadedImages(inputImages = []) {
  const images = Array.isArray(inputImages) ? inputImages : [inputImages].filter(Boolean);

  return images.map((item, index) => {
    if (typeof item === 'string') {
      return {
        url: item,
        alt: '',
        sortOrder: index,
      };
    }

    if (item && typeof item === 'object' && item.url) {
      return {
        url: item.url,
        alt: item.alt || '',
        sortOrder: item.sortOrder ?? index,
      };
    }

    return null;
  }).filter(Boolean);
}

async function uploadFilesForRequest(files = [], folder = 'uploads') {
  if (!Array.isArray(files) || !files.length) return [];

  const uploaded = [];

  for (const file of files) {
    if (!file || !file.buffer) continue;

    const result = await uploadFile(file, folder);
    if (result) {
      uploaded.push({
        url: result.url,
        alt: file.originalname || '',
        sortOrder: uploaded.length,
      });
    }
  }

  return uploaded;
}

async function validateVariantAttributes(attributes) {
  if (!Array.isArray(attributes)) {
    return false;
  }

  if (attributes.some((item) => !item || typeof item !== 'object')) {
    return false;
  }

  const attributeIds = attributes.map((item) => item.attribute).filter(Boolean);
  if (attributeIds.some((id) => !mongoose.isValidObjectId(id))) {
    return false;
  }

  const uniqueAttributeIds = [...new Set(attributeIds.map(String))];
  const attributeCount = await ProductAttribute.countDocuments({
    _id: { $in: uniqueAttributeIds },
    status: { $ne: 'DELETED' },
  });

  return attributeCount === uniqueAttributeIds.length;
}

function withSession(query, session) {
  if (!session || !query || typeof query.session !== 'function') {
    return query;
  }

  return query.session(session);
}

async function supportsMongoTransactions() {
  const db = mongoose.connection && mongoose.connection.db;

  if (!db || typeof db.admin !== 'function') {
    return true;
  }

  try {
    const hello = await db.admin().command({ hello: 1 });
    return Boolean(hello && (hello.setName || hello.msg === 'isdbgrid'));
  } catch (_error) {
    return true;
  }
}

function createHttpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function parseNonNegativeNumber(value, { fieldName, required = false, allowNull = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (allowNull) return null;
    if (required) {
      throw createHttpError(`${fieldName} must be a valid non-negative number`, 400);
    }
    return 0;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed) || parsed < 0) {
    throw createHttpError(`${fieldName} must be a valid non-negative number`, 400);
  }

  return parsed;
}

function normalizeProvidedSku(value) {
  if (value === undefined || value === null) return null;
  const normalized = String(value).trim().toUpperCase().replace(/[^A-Z0-9-_]+/g, '-').replace(/-+/g, '-').replace(/^-+|-+$/g, '');
  return normalized || null;
}

function normalizeProvidedBarcode(value) {
  if (value === undefined || value === null) return null;
  const normalized = String(value).trim().toUpperCase().replace(/[^A-Z0-9-]+/g, '');
  return normalized || null;
}

function buildVariantCombinationKey(attributes = []) {
  if (!Array.isArray(attributes) || attributes.length === 0) {
    return 'DEFAULT';
  }

  return attributes
    .map((item) => `${String(item.attribute)}:${String(item.option)}`)
    .sort((a, b) => a.localeCompare(b))
    .join('|');
}

function flattenRequestFiles(reqFiles = {}) {
  if (!reqFiles) return [];

  if (Array.isArray(reqFiles)) {
    return reqFiles.filter(Boolean);
  }

  if (typeof reqFiles === 'object') {
    return Object.values(reqFiles)
      .flatMap((value) => (Array.isArray(value) ? value : [value]))
      .filter(Boolean);
  }

  return [];
}

async function generateUniqueSku(productId, baseString = '') {
  const timestamp = Date.now();
  const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
  let sku = `SKU-${timestamp}-${random}`.toUpperCase();

  // Check if SKU already exists, if so regenerate
  let attempt = 0;
  const maxAttempts = 5;

  while (attempt < maxAttempts) {
    const exists = await ProductVariant.exists({ sku });
    if (!exists) {
      return sku;
    }
    sku = `SKU-${timestamp}-${random}-${attempt + 1}`.toUpperCase();
    attempt += 1;
  }

  throw createHttpError('Failed to generate unique SKU after multiple attempts', 500);
}

async function generateUniqueBarcode(productId, baseString = '') {
  const timestamp = Date.now().toString().slice(-8);
  const random = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
  let barcode = `${timestamp}${random}`.toUpperCase();

  // Check if barcode already exists, if so regenerate
  let attempt = 0;
  const maxAttempts = 5;

  while (attempt < maxAttempts) {
    const exists = await ProductVariant.exists({ barcode });
    if (!exists) {
      return barcode;
    }
    const randomRetry = Math.floor(Math.random() * 1000000).toString().padStart(6, '0');
    barcode = `${timestamp}${randomRetry}-${attempt + 1}`.toUpperCase();
    attempt += 1;
  }

  throw createHttpError('Failed to generate unique barcode after multiple attempts', 500);
}

function collectVariantUploadFiles(reqFiles = {}) {
  return flattenRequestFiles(reqFiles).filter((file) => {
    const fieldName = file?.fieldname;
    return fieldName === 'images' || fieldName === 'variantImages' || fieldName === 'variantImage';
  });
}

function isAdminLikeRoleName(roleName) {
  if (!roleName) return false;
  return /admin/i.test(String(roleName));
}

async function hasWarehouseAccessForUser({ user, warehouseId, session = null }) {
  if (!user || !user._id) return false;
  if (!mongoose.isValidObjectId(warehouseId)) return false;

  if (isAdminLikeRoleName(user.role?.name)) {
    return true;
  }

  const assignment = await withSession(
    UserWarehouse.exists({
      user: user._id,
      warehouse: warehouseId,
      status: 'ACTIVE',
    }),
    session
  );

  return Boolean(assignment);
}

async function validateVariantAttributeSelections(attributes, { session = null } = {}) {
  if (!Array.isArray(attributes)) {
    throw createHttpError('Variant attributes must be an array', 400);
  }

  if (attributes.some((item) => !item || typeof item !== 'object')) {
    throw createHttpError('Each variant attribute must be an object', 400);
  }

  const normalized = attributes.map((item) => ({
    attribute: item.attribute ? String(item.attribute).trim() : '',
    option: item.option ? String(item.option).trim() : '',
  }));

  if (normalized.some((item) => !mongoose.isValidObjectId(item.attribute))) {
    throw createHttpError('Variant attributes must contain valid ProductAttribute IDs', 400);
  }

  if (normalized.some((item) => !mongoose.isValidObjectId(item.option))) {
    throw createHttpError('Variant attributes must contain valid ProductAttributeOption IDs', 400);
  }

  const seenAttributes = new Set();
  for (const item of normalized) {
    if (seenAttributes.has(item.attribute)) {
      throw createHttpError('Variant attributes cannot include the same attribute more than once', 400);
    }
    seenAttributes.add(item.attribute);
  }

  const attributeIds = [...new Set(normalized.map((item) => item.attribute))];
  const optionIds = [...new Set(normalized.map((item) => item.option))];

  const [attributeDocs, optionDocs] = await Promise.all([
    withSession(
      ProductAttribute.find({
        _id: { $in: attributeIds },
        status: 'ACTIVE',
      }).select('_id status').lean(),
      session
    ),
    withSession(
      ProductAttributeOption.find({
        _id: { $in: optionIds },
        status: 'ACTIVE',
      }).select('_id attribute status').lean(),
      session
    ),
  ]);

  if (attributeDocs.length !== attributeIds.length) {
    throw createHttpError('One or more ProductAttribute records were not found or are inactive', 400);
  }

  if (optionDocs.length !== optionIds.length) {
    throw createHttpError('One or more ProductAttributeOption records were not found or are inactive', 400);
  }

  const optionById = new Map(optionDocs.map((doc) => [String(doc._id), String(doc.attribute)]));
  for (const item of normalized) {
    const ownerAttribute = optionById.get(item.option);
    if (!ownerAttribute || ownerAttribute !== item.attribute) {
      throw createHttpError('Each ProductAttributeOption must belong to the specified ProductAttribute', 400);
    }
  }

  return normalized.map((item) => ({
    attribute: item.attribute,
    option: item.option,
  }));
}

async function listProductVariants(req, res) {
  try {
    const { productId } = req.params;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ message: 'Product ID must be valid' });
    }

    const productExists = await Product.exists({ _id: productId, status: { $ne: 'DELETED' } });
    if (!productExists) {
      return res.status(404).json({ message: 'Product not found' });
    }

    const variants = await ProductVariant.find({ product: productId, status: { $ne: 'DELETED' } })
      .populate('attributes.attribute', 'name slug type unit options')
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      count: variants.length,
      variants,
    });
  } catch (error) {
    console.error('List product variants error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function createProductVariant(req, res) {
  try {
    const { productId } = req.params;
    const payload = {
      ...req.body,
      attributes: parseJsonInput(req.body.attributes, []),
      warehouses: parseJsonInput(req.body.warehouses, []),
      metadata: parseJsonInput(req.body.metadata, {}),
      images: normalizeUploadedImages(parseJsonInput(req.body.images, [])),
    };
    const pricing = discountFields(payload);
    Object.assign(payload, pricing);
    const uploadedFiles = await uploadFilesForRequest(req.files || [], 'product-variants');
    let {
      sku,
      barcode,
      name = '',
      attributes = [],
      costPrice = 0,
      sellingPrice,
      compareAtPrice = null,
      weight = 0,
      weightUnit = 'kg',
      status = 'ACTIVE',
      metadata = {},
      warehouses = [],
    } = payload;

    if (!mongoose.isValidObjectId(productId)) {
      return res.status(400).json({ message: 'Product ID must be valid' });
    }

    const product = await Product.findOne({ _id: productId, status: { $ne: 'DELETED' } }).lean();
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (sellingPrice === undefined || sellingPrice === null || Number(sellingPrice) < 0) {
      return res.status(400).json({ message: 'sellingPrice is required and must be non-negative' });
    }

    if (status && !['ACTIVE', 'INACTIVE'].includes(status)) {
      return res.status(400).json({ message: 'Variant status is invalid' });
    }

    if (weightUnit && !['g', 'kg', 'lb'].includes(weightUnit)) {
      return res.status(400).json({ message: 'weightUnit is invalid' });
    }

    if (!(await validateVariantAttributes(attributes))) {
      return res.status(400).json({ message: 'attributes must contain valid ProductAttribute IDs' });
    }

    // Handle SKU: Use provided SKU or auto-generate if not provided
    const finalSku = sku && typeof sku === 'string' && sku.trim()
      ? sku.trim().toUpperCase()
      : await generateUniqueSku(productId);

    // Handle Barcode: Use provided barcode or auto-generate if not provided
    const finalBarcode = barcode && typeof barcode === 'string' && barcode.trim()
      ? barcode.trim().toUpperCase()
      : await generateUniqueBarcode(productId);

    const variant = await ProductVariant.create({
      product: productId,
      sku: finalSku,
      barcode: finalBarcode,
      name: name.trim(),
      attributes: attributes.map((item) => ({
        attribute: item.attribute,
        value: item.value,
        displayValue: item.displayValue || String(item.value || '').trim(),
      })),
      costPrice: Number(costPrice) || 0,
      sellingPrice: Number(sellingPrice),
      compareAtPrice: compareAtPrice === null ? null : Number(compareAtPrice),
      ...pricing,
      weight: Number(weight) || 0,
      weightUnit,
      images: [...payload.images, ...uploadedFiles],
      status,
      metadata,
    });

    // Initialize warehouse inventory if warehouses are provided
    const inventoryRecords = [];
    const warehouseStocks = Array.isArray(warehouses) ? warehouses : [];

    if (warehouseStocks.length > 0) {
      const seenWarehouseIds = new Set();

      for (const stock of warehouseStocks) {
        if (!stock || !stock.warehouse || !mongoose.isValidObjectId(stock.warehouse)) {
          return res.status(400).json({ message: `Invalid warehouse ID provided for variant ${variant.sku}` });
        }

        const warehouseId = String(stock.warehouse);
        if (seenWarehouseIds.has(warehouseId)) {
          return res.status(400).json({ message: `Duplicate warehouse allocations for variant ${variant.sku}` });
        }
        seenWarehouseIds.add(warehouseId);

        const warehouseExists = await Warehouse.exists({ _id: stock.warehouse, status: { $ne: 'DELETED' } });
        if (!warehouseExists) {
          return res.status(400).json({ message: `Warehouse ${stock.warehouse} was not found` });
        }

        const userCanAccessWarehouse = await hasWarehouseAccessForUser({
          user: req.user,
          warehouseId: stock.warehouse,
        });

        if (!userCanAccessWarehouse) {
          return res.status(403).json({ message: `You are not authorized to manage inventory for warehouse ${stock.warehouse}` });
        }

        const quantity = parseNonNegativeNumber(stock.quantity, {
          fieldName: 'quantity',
          required: true,
        });

        const unitCost = parseNonNegativeNumber(stock.unitCost, {
          fieldName: 'unitCost',
          required: false,
        });

        const reservedQuantity = parseNonNegativeNumber(stock.reservedQuantity, {
          fieldName: 'reservedQuantity',
          required: false,
        });

        if (reservedQuantity > quantity) {
          return res.status(400).json({ message: `reservedQuantity cannot exceed quantity for variant ${variant.sku}` });
        }

        const result = await inventoryService.initializeOpeningBalance({
          variant: variant._id,
          warehouse: stock.warehouse,
          product: productId,
          quantity,
          unitCost,
          reason: stock.reason || 'Initial stock setup',
          referenceType: stock.referenceType || 'VARIANT_CREATION',
          referenceId: variant._id,
          performedBy: req.user._id,
          notes: stock.notes || 'Initial inventory created with variant',
          metadata: { source: 'variant_creation', ...(stock.metadata || {}) },
          reservedQuantity,
        });

        inventoryRecords.push({
          variantId: variant._id,
          warehouseId: stock.warehouse,
          balance: result.balance,
          transaction: result.transaction,
        });
      }
    }

    return res.status(201).json({
      message: 'Product variant created successfully',
      variant,
      inventory: inventoryRecords,
    });
  } catch (error) {
    console.error('Create product variant error:', error);

    if (error.code === 11000) {
      return res.status(409).json({ message: 'A variant with this SKU or barcode already exists' });
    }

    if (error && error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message || 'Request is invalid' });
    }

    return res.status(500).json({ message: error.message || 'Internal server error' });
  }
}

async function getProductVariant(req, res) {
  try {
    const { productId, id } = req.params;

    if (!mongoose.isValidObjectId(productId) || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Product ID and Variant ID must be valid' });
    }

    const variant = await ProductVariant.findOne({ _id: id, product: productId, status: { $ne: 'DELETED' } })
      .populate('attributes.attribute', 'name slug type unit options')
      .lean();

    if (!variant) {
      return res.status(404).json({ message: 'Product variant not found' });
    }

    return res.status(200).json({ variant });
  } catch (error) {
    console.error('Get product variant error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

async function updateProductVariant(req, res) {
  const session = await mongoose.startSession();
  const canUseTransactions = await supportsMongoTransactions();

  try {
    const { productId, id } = req.params;
    const rawPayload = req.body && (req.body.variant || req.body.variantData || req.body);
    const parsedVariantData = parseJsonInput(rawPayload && rawPayload.variant ? rawPayload.variant : rawPayload, {});
    const payload = parsedVariantData && Object.keys(parsedVariantData).length ? parsedVariantData : (rawPayload || {});

    const uploadedFiles = await uploadFilesForRequest(collectVariantUploadFiles(req.files || {}), 'product-variants');

    if (!mongoose.isValidObjectId(productId) || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Product ID and Variant ID must be valid' });
    }

    if (canUseTransactions) {
      await session.startTransaction();
    } else {
      console.warn('updateProductVariant: Mongo deployment does not support transactions; running without atomic transaction.');
    }

    const variant = await withSession(ProductVariant.findOne({ _id: id, product: productId }), session);
    if (!variant || variant.status === 'DELETED') {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }
      return res.status(404).json({ message: 'Product variant not found' });
    }

    const productExists = await withSession(Product.exists({ _id: productId, status: { $ne: 'DELETED' } }), session);
    if (!productExists) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }
      return res.status(404).json({ message: 'Product not found' });
    }

    if (payload.sku !== undefined && !normalizeProvidedSku(payload.sku)) {
      throw createHttpError('SKU must be a non-empty string', 400);
    }

    if (payload.status !== undefined && !['ACTIVE', 'INACTIVE', 'DELETED'].includes(payload.status)) {
      throw createHttpError('Variant status is invalid', 400);
    }

    const parsedAttributes = payload.attributes !== undefined
      ? parseJsonInput(payload.attributes, [])
      : undefined;
    if (parsedAttributes !== undefined && !Array.isArray(parsedAttributes)) {
      throw createHttpError('attributes must be an array', 400);
    }

    const update = {
      deletedAt: payload.status === 'DELETED' ? new Date() : null,
    };

    if (payload.sellingPrice !== undefined) {
      update.sellingPrice = parseNonNegativeNumber(payload.sellingPrice, {
        fieldName: 'sellingPrice',
        required: true,
      });
    }

    if (payload.costPrice !== undefined) {
      update.costPrice = parseNonNegativeNumber(payload.costPrice, {
        fieldName: 'costPrice',
        required: false,
      });
    }

    if (payload.compareAtPrice !== undefined) {
      update.compareAtPrice = parseNonNegativeNumber(payload.compareAtPrice, {
        fieldName: 'compareAtPrice',
        required: false,
        allowNull: true,
      });
    }

    Object.assign(update, discountFields(payload, variant));

    if (payload.weight !== undefined) {
      update.weight = parseNonNegativeNumber(payload.weight, {
        fieldName: 'weight',
        required: false,
      });
    }

    if (payload.weightUnit !== undefined && !['g', 'kg', 'lb'].includes(payload.weightUnit)) {
      throw createHttpError('weightUnit is invalid', 400);
    }

    const normalizedSku = payload.sku !== undefined ? normalizeProvidedSku(payload.sku) : String(variant.sku || '').trim().toUpperCase();
    const normalizedBarcode = payload.barcode !== undefined ? normalizeProvidedBarcode(payload.barcode) : (variant.barcode || null);

    const skuTakenByAnother = await withSession(
      ProductVariant.exists({
        _id: { $ne: id },
        sku: normalizedSku,
        status: { $ne: 'DELETED' },
      }),
      session
    );

    if (skuTakenByAnother) {
      const err = new Error('A variant with this SKU already exists.');
      err.code = 11000;
      err.keyPattern = { sku: 1 };
      throw err;
    }

    if (normalizedBarcode) {
      const barcodeTakenByAnother = await withSession(
        ProductVariant.exists({
          _id: { $ne: id },
          barcode: normalizedBarcode,
          status: { $ne: 'DELETED' },
        }),
        session
      );

      if (barcodeTakenByAnother) {
        const err = new Error('A variant with this barcode already exists.');
        err.code = 11000;
        err.keyPattern = { barcode: 1 };
        throw err;
      }
    }

    if (parsedAttributes !== undefined) {
      const hasOptionPayload = parsedAttributes.length > 0 && parsedAttributes.every((item) => item && item.option);

      if (hasOptionPayload) {
        const normalizedVariantAttributes = await validateVariantAttributeSelections(parsedAttributes, { session });
        const combinationKey = buildVariantCombinationKey(normalizedVariantAttributes);

        const combinationTakenByAnother = await withSession(
          ProductVariant.exists({
            _id: { $ne: id },
            product: productId,
            combinationKey,
            status: { $ne: 'DELETED' },
          }),
          session
        );

        if (combinationTakenByAnother) {
          const err = new Error('A variant with this attribute combination already exists for this product.');
          err.code = 11000;
          err.keyPattern = { combinationKey: 1 };
          throw err;
        }

        update.attributes = normalizedVariantAttributes.map((item) => ({
          attribute: item.attribute,
          option: item.option,
        }));
        update.combinationKey = combinationKey;
      } else {
        if (!(await validateVariantAttributes(parsedAttributes))) {
          throw createHttpError('attributes must contain valid ProductAttribute IDs', 400);
        }

        update.attributes = parsedAttributes.map((item) => ({
          attribute: item.attribute,
          value: item.value,
          displayValue: item.displayValue || String(item.value || '').trim(),
        }));
        update.combinationKey = null;
      }
    }

    if (payload.sku !== undefined) update.sku = normalizedSku;
    if (payload.barcode !== undefined) update.barcode = normalizedBarcode;
    if (payload.name !== undefined) update.name = payload.name?.trim?.() || '';
    if (payload.weightUnit !== undefined) update.weightUnit = payload.weightUnit;
    if (payload.status !== undefined) update.status = payload.status;

    const parsedMetadata = payload.metadata !== undefined ? parseJsonInput(payload.metadata, {}) : undefined;
    if (parsedMetadata !== undefined) {
      update.metadata = parsedMetadata || {};
    }

    const parsedImages = payload.images !== undefined ? parseJsonInput(payload.images, []) : undefined;
    if (parsedImages !== undefined) update.images = normalizeUploadedImages(parsedImages);
    if (uploadedFiles.length) {
      const currentImages = update.images || normalizeUploadedImages(variant.images || []);
      update.images = [...currentImages, ...uploadedFiles];
    }

    const inventoryRecords = [];
    const parsedWarehouses = payload.warehouses !== undefined ? parseJsonInput(payload.warehouses, []) : undefined;

    if (parsedWarehouses !== undefined) {
      if (!Array.isArray(parsedWarehouses) || parsedWarehouses.length === 0) {
        throw createHttpError('warehouses must be a non-empty array when provided', 400);
      }

      const seenWarehouseIds = new Set();

      for (const stock of parsedWarehouses) {
        if (!stock || !stock.warehouse || !mongoose.isValidObjectId(stock.warehouse)) {
          throw createHttpError('warehouses contains an invalid warehouse ID', 400);
        }

        const warehouseId = String(stock.warehouse);
        if (seenWarehouseIds.has(warehouseId)) {
          throw createHttpError('warehouses contains duplicate warehouse allocations', 400);
        }
        seenWarehouseIds.add(warehouseId);

        const warehouseExists = await withSession(
          Warehouse.exists({ _id: stock.warehouse, status: { $ne: 'DELETED' } }),
          session
        );
        if (!warehouseExists) {
          throw createHttpError(`Warehouse ${stock.warehouse} was not found`, 400);
        }

        const userCanAccessWarehouse = await hasWarehouseAccessForUser({
          user: req.user,
          warehouseId: stock.warehouse,
          session,
        });

        if (!userCanAccessWarehouse) {
          throw createHttpError(`You are not authorized to manage inventory for warehouse ${stock.warehouse}`, 403);
        }

        const quantity = parseNonNegativeNumber(stock.quantity, {
          fieldName: 'quantity',
          required: true,
        });

        const unitCost = parseNonNegativeNumber(stock.unitCost, {
          fieldName: 'unitCost',
          required: false,
        });

        const reservedQuantity = parseNonNegativeNumber(stock.reservedQuantity, {
          fieldName: 'reservedQuantity',
          required: false,
        });

        if (reservedQuantity > quantity) {
          throw createHttpError('reservedQuantity cannot exceed quantity', 400);
        }

        const result = await inventoryService.initializeOpeningBalance({
          variant: id,
          warehouse: stock.warehouse,
          product: productId,
          quantity,
          unitCost,
          reason: stock.reason || 'Inventory sync from variant update API',
          referenceType: stock.referenceType || 'PRODUCT_SETUP',
          referenceId: stock.referenceId || productId,
          performedBy: req.user._id,
          notes: stock.notes || 'Inventory synced from variant update',
          metadata: { source: 'product_variant_update', ...(stock.metadata || {}) },
          reservedQuantity,
          session,
        });

        inventoryRecords.push({
          variantId: id,
          warehouseId: stock.warehouse,
          balance: result.balance,
          transaction: result.transaction,
        });
      }
    }

    const updatedVariant = await withSession(
      ProductVariant.findByIdAndUpdate(id, update, {
        returnDocument: 'after',
        runValidators: true,
      }).populate('attributes.attribute', 'name slug type unit options'),
      session
    );

    if (session.inTransaction()) {
      await session.commitTransaction();
    }

    return res.status(200).json({
      message: 'Product variant updated successfully',
      variant: updatedVariant,
      inventory: inventoryRecords,
    });
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    console.error('Update product variant error:', error);

    if (error.code === 11000) {
      const keyField = error.keyPattern ? Object.keys(error.keyPattern)[0] : null;
      const map = {
        sku: 'A variant with this SKU already exists',
        barcode: 'A variant with this barcode already exists',
        combinationKey: 'A variant with this attribute combination already exists for this product',
      };

      return res.status(409).json({ message: map[keyField] || 'A variant with this SKU or barcode already exists' });
    }

    if (error && error.statusCode) {
      return res.status(error.statusCode).json({ message: error.message || 'Request is invalid' });
    }

    return res.status(500).json({ message: error.message || 'Internal server error' });
  } finally {
    await session.endSession();
  }
}

async function softDeleteProductVariant(req, res) {
  try {
    const { productId, id } = req.params;

    if (!mongoose.isValidObjectId(productId) || !mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: 'Product ID and Variant ID must be valid' });
    }

    const variant = await ProductVariant.findOne({ _id: id, product: productId });
    if (!variant) {
      return res.status(404).json({ message: 'Product variant not found' });
    }

    if (variant.status === 'DELETED') {
      return res.status(400).json({ message: 'Product variant is already deleted' });
    }

    variant.status = 'DELETED';
    variant.deletedAt = new Date();
    await variant.save();

    return res.status(200).json({
      message: 'Product variant deleted successfully',
      variant,
    });
  } catch (error) {
    console.error('Delete product variant error:', error);
    return res.status(500).json({ message: 'Internal server error' });
  }
}

module.exports = {
  listProductVariants,
  createProductVariant,
  getProductVariant,
  updateProductVariant,
  softDeleteProductVariant,
};
