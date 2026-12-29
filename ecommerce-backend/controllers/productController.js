const { discountFields } = require("../services/variantPricing");
const mongoose = require("mongoose");

const Product = require("../models/Product");
const ProductVariant = require("../models/ProductVariant");
const ProductAttribute = require("../models/ProductAttribute");
const ProductAttributeOption = require("../models/ProductAttributeOption");
const Brand = require("../models/Brand");
const Category = require("../models/Category");
const Warehouse = require("../models/Warehouse");
const UserWarehouse = require("../models/UserWarehouse");
const InventoryBalance = require("../models/InventoryBalance");
const InventoryTransaction = require("../models/InventoryTransaction");
const inventoryService = require("../services/InventoryService");
const { uploadFile } = require("../services/fileUploadService");
const {
  CollectionInputError,
  resolveCollectionIds,
} = require("../services/productCollectionService");

function parseJsonInput(value, fallback = []) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }

  if (typeof value === "string") {
    try {
      return JSON.parse(value);
    } catch (_error) {
      return fallback;
    }
  }

  return value;
}

function normalizeUploadedImages(inputImages = []) {
  const images = Array.isArray(inputImages)
    ? inputImages
    : [inputImages].filter(Boolean);

  return images
    .map((item, index) => {
      if (typeof item === "string") {
        return { url: item, alt: "", sortOrder: index };
      }

      if (item && typeof item === "object" && item.url) {
        return {
          url: item.url,
          alt: item.alt || "",
          sortOrder: item.sortOrder ?? index,
        };
      }

      return null;
    })
    .filter(Boolean);
}

function normalizeObjectIdList(value) {
  if (value === undefined || value === null || value === "") {
    return [];
  }

  if (Array.isArray(value)) {
    return value.flatMap((item) => normalizeObjectIdList(item));
  }

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return [];

    try {
      return normalizeObjectIdList(JSON.parse(trimmed));
    } catch (_error) {
      return trimmed
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }

  if (typeof value === "object" && value._id) {
    return [String(value._id)];
  }

  return [String(value).trim()].filter(Boolean);
}

function getDuplicateConflictMessage(error) {
  if (!error || error.code !== 11000) {
    return {
      message: "A product, variant, or warehouse stock entry already exists.",
      field: null,
      type: "unknown",
    };
  }

  const keyField = error.keyPattern ? Object.keys(error.keyPattern)[0] : null;

  const map = {
    slug: {
      message: "A product with this slug already exists.",
      field: "slug",
      type: "product",
    },
    sku: {
      message: "A variant with this SKU already exists.",
      field: "sku",
      type: "variant",
    },
    barcode: {
      message: "A variant with this barcode already exists.",
      field: "barcode",
      type: "variant",
    },
    combinationKey: {
      message:
        "A variant with this attribute combination already exists for this product.",
      field: "combinationKey",
      type: "variant",
    },
    product: {
      message: "A product inventory record already exists for this product.",
      field: "product",
      type: "product",
    },
    warehouse: {
      message: "A warehouse stock record already exists for this warehouse.",
      field: "warehouse",
      type: "warehouse",
    },
  };

  return (
    map[keyField] || {
      message: "A product, variant, or warehouse stock entry already exists.",
      field: keyField || null,
      type: "unknown",
    }
  );
}

function withSession(query, session) {
  if (!session || !query || typeof query.session !== "function") {
    return query;
  }

  return query.session(session);
}

async function supportsMongoTransactions() {
  const db = mongoose.connection && mongoose.connection.db;

  // In tests or when connection metadata is unavailable, keep current behavior.
  if (!db || typeof db.admin !== "function") {
    return true;
  }

  try {
    const hello = await db.admin().command({ hello: 1 });
    return Boolean(hello && (hello.setName || hello.msg === "isdbgrid"));
  } catch (_error) {
    return true;
  }
}

function createHttpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function normalizeTokenSegment(value, maxLength = 12) {
  const normalized = String(value || "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

  return normalized.slice(0, maxLength);
}

function normalizeProvidedSku(value) {
  if (value === undefined || value === null) return null;
  const normalized = String(value)
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return normalized || null;
}

function normalizeProvidedBarcode(value) {
  if (value === undefined || value === null) return null;
  const normalized = String(value)
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]+/g, "");
  return normalized || null;
}

function buildVariantCombinationKey(attributes = []) {
  if (!Array.isArray(attributes) || attributes.length === 0) {
    return "DEFAULT";
  }

  return attributes
    .map((item) => `${String(item.attribute)}:${String(item.option)}`)
    .sort((a, b) => a.localeCompare(b))
    .join("|");
}

function parseNonNegativeNumber(
  value,
  { fieldName, required = false, allowNull = false } = {},
) {
  if (value === undefined || value === null || value === "") {
    if (allowNull) return null;
    if (required) {
      throw createHttpError(
        `${fieldName} must be a valid non-negative number`,
        400,
      );
    }
    return 0;
  }

  const parsed = Number(value);
  if (!Number.isFinite(parsed) || Number.isNaN(parsed) || parsed < 0) {
    throw createHttpError(
      `${fieldName} must be a valid non-negative number`,
      400,
    );
  }

  return parsed;
}

function parseBooleanInput(value, fallback = false) {
  if (value === undefined || value === null || value === "") {
    return fallback;
  }

  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value === "number") {
    return value === 1;
  }

  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "y"].includes(normalized)) return true;
    if (["false", "0", "no", "n"].includes(normalized)) return false;
  }

  return Boolean(value);
}

function parseDeliveryType(value, { defaultValue = "NORMAL", required = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (required) {
      throw createHttpError("deliveryType must be either NORMAL or EXPRESS", 400);
    }
    return defaultValue;
  }

  const normalized = String(value).trim().toUpperCase();
  if (!["NORMAL", "EXPRESS"].includes(normalized)) {
    throw createHttpError("deliveryType must be either NORMAL or EXPRESS", 400);
  }

  return normalized;
}

function isAdminLikeRoleName(roleName) {
  if (!roleName) return false;
  return /admin/i.test(String(roleName));
}

async function generateUniqueSku({
  productName,
  variantName,
  variantIndex,
  isTaken,
  seenSkus,
}) {
  const productPart = normalizeTokenSegment(productName, 8) || "PRODUCT";
  const variantPart = normalizeTokenSegment(variantName, 8) || "ITEM";
  const base = `${productPart}-${variantPart}-${String(variantIndex + 1).padStart(3, "0")}`;

  for (let attempt = 0; attempt < 25; attempt += 1) {
    const suffix = attempt === 0 ? "" : `-${String(attempt).padStart(2, "0")}`;
    const candidate = `${base}${suffix}`;
    if (seenSkus.has(candidate)) continue;

    // eslint-disable-next-line no-await-in-loop
    const taken = await isTaken(candidate);
    if (!taken) {
      seenSkus.add(candidate);
      return candidate;
    }
  }

  throw new Error("Unable to generate a unique SKU for this variant");
}

async function generateUniqueBarcode({ isTaken, seenBarcodes }) {
  const seed = Date.now().toString().slice(-8);

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const randomPart = String(Math.floor(Math.random() * 1000000)).padStart(
      6,
      "0",
    );
    const suffix = String(attempt).padStart(2, "0");
    const candidate = `INT-${seed}${randomPart}${suffix}`;
    if (seenBarcodes.has(candidate)) continue;

    // eslint-disable-next-line no-await-in-loop
    const taken = await isTaken(candidate);
    if (!taken) {
      seenBarcodes.add(candidate);
      return candidate;
    }
  }

  throw new Error("Unable to generate a unique barcode for this variant");
}

function normalizeIndexedUploadedFiles(files = []) {
  const arrayFiles = Array.isArray(files) ? files : Object.values(files || {});
  const mapped = {};

  for (const file of arrayFiles.flat()) {
    if (!file || !file.originalname) continue;

    let index = null;
    const match = file.fieldname && file.fieldname.match(/\[(\d+)\]$/);

    if (match) {
      index = Number(match[1]);
    } else if (file.fieldname) {
      const fallbackMatch = file.fieldname.match(/(\d+)$/);
      if (fallbackMatch) index = Number(fallbackMatch[1]);
    }

    if (index === null || Number.isNaN(index)) {
      index = Object.keys(mapped).length;
    }

    if (!mapped[index]) mapped[index] = [];
    mapped[index].push(file);
  }

  return mapped;
}

function flattenRequestFiles(reqFiles = {}) {
  if (!reqFiles) return [];

  if (Array.isArray(reqFiles)) {
    return reqFiles.filter(Boolean);
  }

  if (typeof reqFiles === "object") {
    return Object.values(reqFiles)
      .flatMap((value) => (Array.isArray(value) ? value : [value]))
      .filter(Boolean);
  }

  return [];
}

function collectProductUploadFiles(reqFiles = {}) {
  return flattenRequestFiles(reqFiles).filter((file) => {
    const fieldName = file?.fieldname;
    return fieldName === "images" || fieldName === "productImages";
  });
}

function collectVariantUploadFiles(reqFiles = {}) {
  return flattenRequestFiles(reqFiles).filter((file) => {
    const fieldName = file?.fieldname;
    return (
      fieldName === "variantImages" ||
      fieldName === "variantImage" ||
      /^variantImages\[\d+\]$/.test(fieldName) ||
      /^variantImage\[\d+\]$/.test(fieldName)
    );
  });
}

async function uploadFilesForRequest(files = [], folder = "uploads") {
  if (!Array.isArray(files) || !files.length) return [];

  const uploaded = [];

  for (const file of files) {
    if (!file || !file.buffer) continue;

    const result = await uploadFile(file, folder);
    if (result) {
      uploaded.push({
        url: result.url,
        alt: file.originalname || "",
        sortOrder: uploaded.length,
      });
    }
  }

  return uploaded;
}

function slugify(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 180);
}

async function generateUniqueProductSlug(
  name,
  existingId = null,
  session = null,
) {
  const baseSlug = slugify(name) || "product";
  let slug = baseSlug;
  let suffix = 1;

  while (
    await withSession(
      Product.exists({ slug, _id: { $ne: existingId } }),
      session,
    )
  ) {
    slug = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  return slug;
}

async function validateBrand(brandId, session = null) {
  if (!brandId) return true;
  if (!mongoose.isValidObjectId(brandId)) return false;
  return Boolean(
    await withSession(
      Brand.exists({ _id: brandId, status: "ACTIVE" }),
      session,
    ),
  );
}

async function validateCategories(categoryIds, session = null) {
  if (!Array.isArray(categoryIds)) return false;
  const uniqueIds = [...new Set(categoryIds.map(String))];
  if (!uniqueIds.length) return true;

  if (uniqueIds.some((id) => !mongoose.isValidObjectId(id))) {
    return false;
  }

  const categoryCount = await withSession(
    Category.countDocuments({ _id: { $in: uniqueIds } }),
    session,
  );
  return categoryCount === uniqueIds.length;
}

async function validateAttributeValues(attributes, session = null) {
  if (!Array.isArray(attributes)) {
    return false;
  }

  if (attributes.some((item) => !item || typeof item !== "object")) {
    return false;
  }

  const attributeIds = attributes.map((item) => item.attribute).filter(Boolean);
  if (attributeIds.some((id) => !mongoose.isValidObjectId(id))) {
    return false;
  }

  const uniqueAttributeIds = [...new Set(attributeIds.map(String))];
  if (!uniqueAttributeIds.length) {
    return true;
  }

  const attributeCount = await withSession(
    ProductAttribute.countDocuments({
      _id: { $in: uniqueAttributeIds },
      status: { $ne: "DELETED" },
    }),
    session,
  );

  return attributeCount === uniqueAttributeIds.length;
}

async function validateVariantAttributeSelections(
  attributes,
  { session = null } = {},
) {
  if (!Array.isArray(attributes)) {
    throw createHttpError("Variant attributes must be an array", 400);
  }

  if (attributes.some((item) => !item || typeof item !== "object")) {
    throw createHttpError("Each variant attribute must be an object", 400);
  }

  const normalized = attributes.map((item) => ({
    attribute: item.attribute ? String(item.attribute).trim() : "",
    option: item.option ? String(item.option).trim() : "",
  }));

  if (normalized.some((item) => !mongoose.isValidObjectId(item.attribute))) {
    throw createHttpError(
      "Variant attributes must contain valid ProductAttribute IDs",
      400,
    );
  }

  if (normalized.some((item) => !mongoose.isValidObjectId(item.option))) {
    throw createHttpError(
      "Variant attributes must contain valid ProductAttributeOption IDs",
      400,
    );
  }

  const seenAttributes = new Set();
  for (const item of normalized) {
    if (seenAttributes.has(item.attribute)) {
      throw createHttpError(
        "Variant attributes cannot include the same attribute more than once",
        400,
      );
    }
    seenAttributes.add(item.attribute);
  }

  const attributeIds = [...new Set(normalized.map((item) => item.attribute))];
  const optionIds = [...new Set(normalized.map((item) => item.option))];

  const [attributeDocs, optionDocs] = await Promise.all([
    withSession(
      ProductAttribute.find({
        _id: { $in: attributeIds },
        status: "ACTIVE",
      })
        .select("_id status")
        .lean(),
      session,
    ),
    withSession(
      ProductAttributeOption.find({
        _id: { $in: optionIds },
        status: "ACTIVE",
      })
        .select("_id attribute status")
        .lean(),
      session,
    ),
  ]);

  if (attributeDocs.length !== attributeIds.length) {
    throw createHttpError(
      "One or more ProductAttribute records were not found or are inactive",
      400,
    );
  }

  if (optionDocs.length !== optionIds.length) {
    throw createHttpError(
      "One or more ProductAttributeOption records were not found or are inactive",
      400,
    );
  }

  const optionById = new Map(
    optionDocs.map((doc) => [String(doc._id), String(doc.attribute)]),
  );
  for (const item of normalized) {
    const ownerAttribute = optionById.get(item.option);
    if (!ownerAttribute || ownerAttribute !== item.attribute) {
      throw createHttpError(
        "Each ProductAttributeOption must belong to the specified ProductAttribute",
        400,
      );
    }
  }

  return normalized.map((item) => ({
    attribute: item.attribute,
    option: item.option,
  }));
}

async function hasWarehouseAccessForUser({
  user,
  warehouseId,
  session = null,
}) {
  if (!user || !user._id) return false;
  if (!mongoose.isValidObjectId(warehouseId)) return false;

  if (isAdminLikeRoleName(user.role?.name)) {
    return true;
  }

  const assignment = await withSession(
    UserWarehouse.exists({
      user: user._id,
      warehouse: warehouseId,
      status: "ACTIVE",
    }),
    session,
  );

  return Boolean(assignment);
}

function getDefaultVariant(variants = []) {
  if (!variants.length) return null;

  const sortedByPrice = [...variants].sort(
    (a, b) => Number(a.sellingPrice || 0) - Number(b.sellingPrice || 0),
  );
  const activeVariant =
    variants.find((variant) => variant.status === "ACTIVE") || sortedByPrice[0];

  return activeVariant || variants[0];
}

async function buildVariantStockMap(productIds = []) {
  if (!productIds.length) {
    return new Map();
  }

  const balances = await InventoryBalance.find({
    product: { $in: productIds },
    status: { $ne: "DELETED" },
  })
    .populate("warehouse", "name code")
    .lean();

  const stockMap = new Map();
  for (const balance of balances) {
    const variantKey = String(balance.variant);
    if (!stockMap.has(variantKey)) {
      stockMap.set(variantKey, []);
    }

    stockMap.get(variantKey).push({
      warehouseId: balance.warehouse?._id || balance.warehouse,
      warehouseName: balance.warehouse?.name || "Warehouse",
      warehouseCode: balance.warehouse?.code || "",
      quantity: Number(balance.quantity || 0),
      availableQuantity: Number(balance.availableQuantity || 0),
      reservedQuantity: Number(balance.reservedQuantity || 0),
      status: balance.status || "ACTIVE",
      inStock: Number(balance.availableQuantity || 0) > 0,
    });
  }

  return stockMap;
}

async function listProducts(req, res) {
  try {
    const filter = { status: { $ne: "DELETED" } };
    if (req.query?.collection) {
      filter.collections = { $in: await resolveCollectionIds(req.query.collection) };
    }
    const products = await Product.find(filter)
      .populate("brand", "name slug")
      .populate("categories", "name slug")
      .populate("collections", "name key")
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      count: products.length,
      products,
    });
  } catch (error) {
    if (error instanceof CollectionInputError) {
      return res.status(error.statusCode).json({ message: error.message });
    }
    console.error("List products error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

async function getFeaturedProducts(req, res) {
  try {
    const { limit = 8 } = req.query;
    const safeLimit = Number(limit) > 0 ? Math.min(Number(limit), 20) : 8;

    const products = await Product.find({ status: "ACTIVE", isFeatured: true })
      .populate("brand", "name slug")
      .populate("categories", "name slug")
      .sort({ createdAt: -1 })
      .limit(safeLimit)
      .lean();

    if (!products.length) {
      return res.status(200).json({ count: 0, products: [] });
    }

    const productIds = products.map((product) => product._id);
    const variants = await ProductVariant.find({
      product: { $in: productIds },
      status: { $ne: "DELETED" },
    }).lean();

    const variantMap = new Map();
    for (const variant of variants) {
      const key = String(variant.product);
      if (!variantMap.has(key)) {
        variantMap.set(key, []);
      }
      variantMap.get(key).push(variant);
    }

    const stockMap = await buildVariantStockMap(productIds);

    const featuredProducts = products.map((product) => {
      const productVariants = variantMap.get(String(product._id)) || [];
      const defaultVariant = getDefaultVariant(productVariants);
      const variantStock = defaultVariant
        ? stockMap.get(String(defaultVariant._id)) || []
        : [];
      const totalAvailable = variantStock.reduce(
        (sum, item) => sum + Number(item.availableQuantity || 0),
        0,
      );

      return {
        _id: product._id,
        name: product.name,
        slug: product.slug,
        shortDescription: product.shortDescription,
        description: product.description,
        images: product.images || [],
        brand: product.brand,
        categories: product.categories,
        price: defaultVariant ? Number(defaultVariant.sellingPrice || 0) : 0,
        compareAtPrice:
          defaultVariant &&
          defaultVariant.compareAtPrice !== null &&
          defaultVariant.compareAtPrice !== undefined
            ? Number(defaultVariant.compareAtPrice)
            : null,
        defaultVariant: defaultVariant
          ? {
              _id: defaultVariant._id,
              sku: defaultVariant.sku,
              name: defaultVariant.name,
              sellingPrice: Number(defaultVariant.sellingPrice || 0),
              compareAtPrice:
                defaultVariant.compareAtPrice !== null &&
                defaultVariant.compareAtPrice !== undefined
                  ? Number(defaultVariant.compareAtPrice)
                  : null,
              status: defaultVariant.status,
            }
          : null,
        stockSummary: {
          totalAvailable,
          status: totalAvailable > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
          warehousesCount: variantStock.length,
        },
        warehouseStock: variantStock,
      };
    });

    return res.status(200).json({
      count: featuredProducts.length,
      products: featuredProducts,
    });
  } catch (error) {
    console.error("Get featured products error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

async function getStorefrontProducts(req, res) {
  try {
    const {
      category,
      brand,
      featured,
      limit = 20,
      page = 1,
      sort = "newest",
      search = "",
      stockStatus,
    } = req.query;

    const filter = {
      status: "ACTIVE",
      deletedAt: null,
    };

    // ---------------------------------------
    // Filters
    // ---------------------------------------

    if (category && mongoose.isValidObjectId(category)) {
      filter.categories = category;
    }

    if (brand && mongoose.isValidObjectId(brand)) {
      filter.brand = brand;
    }

    if (featured === "true" || featured === "1") {
      filter.isFeatured = true;
    }

    const normalizedSearch = String(search || "").trim();

    if (normalizedSearch) {
      filter.$or = [
        { name: { $regex: normalizedSearch, $options: "i" } },
        { description: { $regex: normalizedSearch, $options: "i" } },
        { shortDescription: { $regex: normalizedSearch, $options: "i" } },
      ];
    }

    // ---------------------------------------
    // Pagination
    // ---------------------------------------

    const parsedLimit = Number(limit);
    const safeLimit =
      Number.isFinite(parsedLimit) && parsedLimit > 0
        ? Math.min(parsedLimit, 100)
        : 20;

    const parsedPage = Number(page);
    const safePage =
      Number.isFinite(parsedPage) && parsedPage > 0
        ? Math.floor(parsedPage)
        : 1;

    // ---------------------------------------
    // Product query
    // ---------------------------------------

    const products = await Product.find(filter)
      .populate("brand", "name slug")
      .populate("categories", "name slug")
      .sort({ createdAt: -1 })
      .lean();

    if (!products.length) {
      return res.status(200).json({
        count: 0,
        total: 0,
        page: safePage,
        limit: safeLimit,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: safePage > 1,
        products: [],
      });
    }

    const productIds = products.map((product) => product._id);

    // ---------------------------------------
    // Fetch variants
    // ---------------------------------------

    const variants = await ProductVariant.find({
      product: { $in: productIds },
      status: { $in: ["ACTIVE", "INACTIVE"] },
      deletedAt: null,
    })
      .select(
        `
        product
        sku
        sellingPrice
        compareAtPrice
        images
        attributes
        status
      `,
      )
      .populate("attributes.attribute", "name slug")
      .populate("attributes.option", "name value slug")
      .lean();

    // ---------------------------------------
    // Group variants by product
    // ---------------------------------------

    const variantMap = new Map();

    for (const variant of variants) {
      const productId = String(variant.product);

      if (!variantMap.has(productId)) {
        variantMap.set(productId, []);
      }

      variantMap.get(productId).push(variant);
    }

    // ---------------------------------------
    // Inventory
    // ---------------------------------------

    const balances = await InventoryBalance.find({
      product: { $in: productIds },
      status: { $ne: "DELETED" },
    })
      .select("product variant quantity availableQuantity reservedQuantity")
      .lean();

    // productId:variantId => stock
    const stockMap = new Map();

    for (const balance of balances) {
      const key = `${String(balance.product)}:${String(balance.variant)}`;

      if (!stockMap.has(key)) {
        stockMap.set(key, {
          availableQuantity: 0,
          quantity: 0,
          reservedQuantity: 0,
        });
      }

      const stock = stockMap.get(key);

      stock.quantity += Number(balance.quantity || 0);
      stock.availableQuantity += Number(balance.availableQuantity || 0);
      stock.reservedQuantity += Number(balance.reservedQuantity || 0);
    }

    // ---------------------------------------
    // Build storefront products
    // ---------------------------------------

    const storefrontProducts = products.map((product) => {
      const productVariants = variantMap.get(String(product._id)) || [];

      const activeVariants = productVariants.filter(
        (variant) => variant.status === "ACTIVE",
      );

      // ---------------------------------------
      // Price information
      // ---------------------------------------

      const prices = activeVariants
        .map((variant) => Number(variant.sellingPrice))
        .filter((price) => Number.isFinite(price));

      const minPrice = prices.length ? Math.min(...prices) : 0;

      const maxPrice = prices.length ? Math.max(...prices) : 0;

      // ---------------------------------------
      // Compare-at price
      // ---------------------------------------

      const comparePrices = activeVariants
        .map((variant) =>
          variant.compareAtPrice !== null &&
          variant.compareAtPrice !== undefined
            ? Number(variant.compareAtPrice)
            : null,
        )
        .filter((price) => price !== null && Number.isFinite(price));

      const maxCompareAtPrice = comparePrices.length
        ? Math.max(...comparePrices)
        : null;

      // ---------------------------------------
      // Variant images
      // ---------------------------------------

      let productImages = product.images || [];

      if (!productImages.length && activeVariants.length) {
        const variantWithImage = activeVariants.find(
          (variant) => Array.isArray(variant.images) && variant.images.length,
        );

        if (variantWithImage) {
          productImages = variantWithImage.images;
        }
      }

      // ---------------------------------------
      // Attribute options
      //
      // Example:
      //
      // Size:
      // 60ml
      // 100ml
      // 150ml
      //
      // Type:
      // EDT
      // EDP
      // ---------------------------------------

      const attributeMap = new Map();

      for (const variant of activeVariants) {
        for (const attribute of variant.attributes || []) {
          const attributeId = String(
            attribute.attribute?._id || attribute.attribute,
          );

          const attributeName =
            attribute.attribute?.name || attribute.displayValue || "Option";

          if (!attributeMap.has(attributeId)) {
            attributeMap.set(attributeId, {
              attributeId,
              name: attributeName,
              values: [],
            });
          }

          const optionValue =
            attribute.option?.name ||
            attribute.option?.value ||
            attribute.displayValue ||
            attribute.value;

          if (optionValue !== undefined && optionValue !== null) {
            const stringValue = String(optionValue);

            const existing = attributeMap.get(attributeId);

            if (!existing.values.includes(stringValue)) {
              existing.values.push(stringValue);
            }
          }
        }
      }

      const options = Array.from(attributeMap.values());

      // ---------------------------------------
      // Stock summary
      // ---------------------------------------

      let totalAvailable = 0;
      let totalQuantity = 0;
      let totalReserved = 0;

      for (const variant of activeVariants) {
        const stock = stockMap.get(
          `${String(product._id)}:${String(variant._id)}`,
        );

        if (!stock) continue;

        totalAvailable += stock.availableQuantity;
        totalQuantity += stock.quantity;
        totalReserved += stock.reservedQuantity;
      }

      let calculatedStockStatus = "OUT_OF_STOCK";

      if (totalAvailable > 10) {
        calculatedStockStatus = "IN_STOCK";
      } else if (totalAvailable > 0) {
        calculatedStockStatus = "LOW_STOCK";
      }

      // ---------------------------------------
      // Main storefront response
      // ---------------------------------------

      return {
        _id: product._id,
        name: product.name,
        slug: product.slug,

        shortDescription: product.shortDescription,

        brand: product.brand,
        categories: product.categories,

        images: productImages,

        isFeatured: product.isFeatured,
        freeDelivery: product.freeDelivery === true,
        deliveryType: product.deliveryType ?? "NORMAL",

        hasVariants: product.hasVariants,
        variantCount: activeVariants.length,

        // Price for listing page
        price: {
          min: minPrice,
          max: maxPrice,
          isRange: minPrice !== maxPrice,
        },

        compareAtPrice: maxCompareAtPrice,

        // Example:
        // [
        //   {
        //     attributeId: "...",
        //     name: "Size",
        //     values: ["60ml", "100ml", "150ml"]
        //   }
        // ]
        options,

        stock: {
          availableQuantity: totalAvailable,
          quantity: totalQuantity,
          reservedQuantity: totalReserved,
          status: calculatedStockStatus,
          inStock: totalAvailable > 0,
        },

        createdAt: product.createdAt,
      };
    });

    // ---------------------------------------
    // Stock filtering
    // ---------------------------------------

    const filteredProducts = storefrontProducts.filter((product) => {
      if (!stockStatus) return true;

      if (stockStatus === "IN_STOCK") {
        return product.stock.availableQuantity > 0;
      }

      if (stockStatus === "LOW_STOCK") {
        return (
          product.stock.availableQuantity > 0 &&
          product.stock.availableQuantity <= 10
        );
      }

      if (stockStatus === "OUT_OF_STOCK") {
        return product.stock.availableQuantity <= 0;
      }

      return true;
    });

    // ---------------------------------------
    // Sorting
    // ---------------------------------------

    const sortKey = String(sort).toLowerCase();

    filteredProducts.sort((a, b) => {
      switch (sortKey) {
        case "price_asc":
          return (
            a.price.min - b.price.min ||
            new Date(b.createdAt) - new Date(a.createdAt)
          );

        case "price_desc":
          return (
            b.price.max - a.price.max ||
            new Date(b.createdAt) - new Date(a.createdAt)
          );

        case "name_asc":
          return (
            String(a.name).localeCompare(String(b.name)) ||
            new Date(b.createdAt) - new Date(a.createdAt)
          );

        case "name_desc":
          return (
            String(b.name).localeCompare(String(a.name)) ||
            new Date(b.createdAt) - new Date(a.createdAt)
          );

        case "featured":
          return (
            Number(b.isFeatured) - Number(a.isFeatured) ||
            new Date(b.createdAt) - new Date(a.createdAt)
          );

        case "newest":
        default:
          return new Date(b.createdAt) - new Date(a.createdAt);
      }
    });

    // ---------------------------------------
    // Pagination
    // ---------------------------------------

    const totalProducts = filteredProducts.length;

    const totalPages = Math.ceil(totalProducts / safeLimit);

    const skip = (safePage - 1) * safeLimit;

    const paginatedProducts = filteredProducts.slice(skip, skip + safeLimit);

    // ---------------------------------------
    // Response
    // ---------------------------------------

    return res.status(200).json({
      success: true,

      count: paginatedProducts.length,

      total: totalProducts,

      page: safePage,

      limit: safeLimit,

      totalPages,

      hasNextPage: safePage < totalPages,

      hasPrevPage: safePage > 1,

      products: paginatedProducts,
    });
  } catch (error) {
    console.error("Get storefront products error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
}

async function createProduct(req, res) {
  try {
    const uploadFiles = req.files || [];
    const input = {
      ...req.body,
      categories: normalizeObjectIdList(req.body.categories),
      attributes: parseJsonInput(req.body.attributes, []),
      seo: parseJsonInput(req.body.seo, {}),
      metadata: parseJsonInput(req.body.metadata, {}),
      images: normalizeUploadedImages(parseJsonInput(req.body.images, [])),
    };

    const uploadedImages = await uploadFilesForRequest(uploadFiles, "products");
    const {
      name,
      description = "",
      shortDescription = "",
      brand,
      deliveryType = "NORMAL",
      categories = [],
      attributes = [],
      hasVariants = false,
      status = "DRAFT",
      isFeatured = false,
      seo = {},
      metadata = {},
    } = input;
    const productImages = [...input.images, ...uploadedImages];

    if (!name || typeof name !== "string" || !name.trim()) {
      return res.status(400).json({ message: "Product name is required" });
    }

    if (
      status &&
      !["DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"].includes(status)
    ) {
      return res.status(400).json({ message: "Product status is invalid" });
    }

    if (!(await validateBrand(brand))) {
      return res.status(400).json({ message: "Brand is invalid or inactive" });
    }

    if (!(await validateCategories(categories))) {
      return res
        .status(400)
        .json({ message: "categories must contain valid active category IDs" });
    }

    if (!(await validateAttributeValues(attributes))) {
      return res
        .status(400)
        .json({
          message: "attributes must contain valid ProductAttribute IDs",
        });
    }

    const collections = await resolveCollectionIds(input.collections);

    const baseSlug = await generateUniqueProductSlug(name);
    const product = await Product.create({
      name: name.trim(),
      slug: baseSlug,
      description: description?.trim?.() || "",
      shortDescription: shortDescription?.trim?.() || "",
      brand: brand || null,
      categories,
      collections,
      attributes: attributes.map((item) => ({
        attribute: item.attribute,
        value: item.value,
        displayValue: item.displayValue || String(item.value || "").trim(),
      })),
      images: productImages,
      hasVariants: Boolean(hasVariants),
      status,
      isFeatured: Boolean(isFeatured),
      deliveryType: parseDeliveryType(deliveryType),
      freeDelivery: parseBooleanInput(input.freeDelivery),
      seo: {
        title: seo?.title || "",
        description: seo?.description || "",
        keywords: Array.isArray(seo?.keywords) ? seo.keywords : [],
      },
      metadata,
    });

    return res.status(201).json({
      message: "Product created successfully",
      product,
    });
  } catch (error) {
    console.error("Create product error:", error);

    if (error instanceof CollectionInputError) {
      return res.status(error.statusCode).json({ message: error.message });
    }

    if (error.code === 11000) {
      return res
        .status(409)
        .json({ message: "A product with this slug already exists" });
    }

    return res
      .status(500)
      .json({ message: error.message || "Internal server error" });
  }
}

async function getProduct(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Product ID must be valid" });
    }

    const product = await Product.findOne({
      _id: id,
      status: { $ne: "DELETED" },
    })
      .populate("brand", "name slug")
      .populate("categories", "name slug")
      .populate("collections", "name key")
      .populate("attributes.attribute", "name slug type unit options")
      .lean();

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const variants = await ProductVariant.find({
      product: id,
      status: { $ne: "DELETED" },
    })
      .populate("attributes.attribute", "name slug type unit options")
      .populate("attributes.option", "label value attribute sortOrder status")
      .sort({ createdAt: -1 })
      .lean();

    const stockMap = await buildVariantStockMap([id]);
    const variantsWithStock = variants.map((variant) => {
      const warehouseStock = stockMap.get(String(variant._id)) || [];
      const totalAvailable = warehouseStock.reduce(
        (sum, item) => sum + Number(item.availableQuantity || 0),
        0,
      );

      const normalizedAttributes = Array.isArray(variant.attributes)
        ? variant.attributes.map((item) => ({
            attribute: item?.attribute || null,
            option: item?.option || null,
          }))
        : [];

      return {
        ...variant,
        attributes: normalizedAttributes,
        stock: {
          totalAvailable,
          status: totalAvailable > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
          warehouses: warehouseStock,
          warehousesCount: warehouseStock.length,
        },
      };
    });

    return res.status(200).json({
      product,
      variants: variantsWithStock,
      variantCount: variantsWithStock.length,
    });
  } catch (error) {
    console.error("Get product error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

async function getStorefrontProductById(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Product ID must be valid" });
    }

    const product = await Product.findOne({ _id: id, status: "ACTIVE" })
      .populate("brand", "name slug")
      .populate("categories", "name slug")
      .populate("attributes.attribute", "name slug type unit options")
      .lean();

    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    const variants = await ProductVariant.find({
      product: id,
      status: "ACTIVE",
    })
      .populate("attributes.attribute", "name slug type unit options")
      .populate("attributes.option", "label value attribute sortOrder status")
      .sort({ createdAt: -1 })
      .lean();

    const stockMap = await buildVariantStockMap([id]);
    const variantsWithStock = variants.map((variant) => {
      const warehouseStock = stockMap.get(String(variant._id)) || [];
      const totalAvailable = warehouseStock.reduce(
        (sum, item) => sum + Number(item.availableQuantity || 0),
        0,
      );

      const normalizedAttributes = Array.isArray(variant.attributes)
        ? variant.attributes.map((item) => ({
            attribute: item?.attribute || null,
            option: item?.option || null,
          }))
        : [];

      return {
        _id: variant._id,
        product: variant.product,
        sku: variant.sku,
        barcode: variant.barcode,
        name: variant.name,
        attributes: normalizedAttributes,
        sellingPrice: Number(variant.sellingPrice || 0),
        compareAtPrice:
          variant.compareAtPrice !== null &&
          variant.compareAtPrice !== undefined
            ? Number(variant.compareAtPrice)
            : null,
        weight: Number(variant.weight || 0),
        weightUnit: variant.weightUnit,
        images: variant.images || [],
        status: variant.status,
        stock: {
          totalAvailable,
          status: totalAvailable > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
          warehouses: warehouseStock,
          warehousesCount: warehouseStock.length,
        },
      };
    });

    return res.status(200).json({
      product,
      variants: variantsWithStock,
      variantCount: variantsWithStock.length,
    });
  } catch (error) {
    console.error("Get storefront product by ID error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

async function updateProduct(req, res) {
  const session = await mongoose.startSession();
  const canUseTransactions = await supportsMongoTransactions();

  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Product ID must be valid" });
    }

    const rawPayload =
      req.body && (req.body.product || req.body.productData || req.body);
    const parsedProductData = parseJsonInput(
      rawPayload && rawPayload.product ? rawPayload.product : rawPayload,
      {},
    );
    const payload =
      parsedProductData && Object.keys(parsedProductData).length
        ? parsedProductData
        : rawPayload || {};

    const uploadedProductImages = await uploadFilesForRequest(
      collectProductUploadFiles(req.files || {}),
      "products",
    );
    const variantUploadFiles = collectVariantUploadFiles(req.files || {});
    const indexedVariantFiles =
      normalizeIndexedUploadedFiles(variantUploadFiles);
    const uploadedVariantImages = await Promise.all(
      Object.keys(indexedVariantFiles)
        .sort((a, b) => Number(a) - Number(b))
        .map(async (index) => {
          const files = await uploadFilesForRequest(
            indexedVariantFiles[index],
            "product-variants",
          );
          return { index: Number(index), files };
        }),
    );

    const variantImageMap = Object.fromEntries(
      uploadedVariantImages.map((entry) => [entry.index, entry.files]),
    );
    const parsedBodyVariants = parseJsonInput(req.body?.variants, undefined);
    const variantsFromBody = Array.isArray(parsedBodyVariants)
      ? parsedBodyVariants
      : Array.isArray(payload.variants)
        ? payload.variants
        : undefined;

    const hasOwn = (obj, key) =>
      Object.prototype.hasOwnProperty.call(obj || {}, key);
    const variantsProvided =
      hasOwn(payload, "variants") || hasOwn(req.body || {}, "variants");

    const parsedImages = parseJsonInput(payload.images, undefined);
    const imagesProvided =
      hasOwn(payload, "images") || hasOwn(req.body || {}, "images");
    const imagesFromBody = normalizeUploadedImages(
      Array.isArray(parsedImages)
        ? parsedImages
        : parsedImages === undefined
          ? []
          : [parsedImages],
    );

    const categoriesProvided =
      hasOwn(payload, "categories") || hasOwn(req.body || {}, "categories");
    const attributesProvided =
      hasOwn(payload, "attributes") || hasOwn(req.body || {}, "attributes");
    const seoProvided = hasOwn(payload, "seo") || hasOwn(req.body || {}, "seo");
    const metadataProvided =
      hasOwn(payload, "metadata") || hasOwn(req.body || {}, "metadata");

    const categories = categoriesProvided
      ? normalizeObjectIdList(payload.categories)
      : undefined;
    const attributes = attributesProvided
      ? parseJsonInput(payload.attributes, [])
      : undefined;
    const seo = seoProvided ? parseJsonInput(payload.seo, {}) : undefined;
    const metadata = metadataProvided
      ? parseJsonInput(payload.metadata, {})
      : undefined;
    const removeMissingVariants = parseBooleanInput(
      payload.removeMissingVariants,
      false,
    );
    const allowNewVariants = parseBooleanInput(payload.allowNewVariants, false);
    const collectionsProvided =
      hasOwn(payload, "collections") || hasOwn(req.body || {}, "collections");
    let collectionIds;
    if (collectionsProvided) {
      try {
        collectionIds = await resolveCollectionIds(
          hasOwn(payload, "collections") ? payload.collections : req.body.collections,
        );
      } catch (collectionError) {
        if (collectionError instanceof CollectionInputError) {
          return res.status(collectionError.statusCode).json({ message: collectionError.message });
        }
        throw collectionError;
      }
    }

    if (canUseTransactions) {
      await session.startTransaction();
    } else {
      console.warn(
        "updateProduct: Mongo deployment does not support transactions; running without atomic transaction.",
      );
    }

    const product = await withSession(Product.findById(id), session);
    if (!product || product.status === "DELETED") {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }
      return res.status(404).json({ message: "Product not found" });
    }

    if (
      payload.name !== undefined &&
      (!payload.name ||
        typeof payload.name !== "string" ||
        !payload.name.trim())
    ) {
      throw createHttpError("Product name must be a non-empty string", 400);
    }

    if (
      payload.brand !== undefined &&
      !(await validateBrand(payload.brand, session))
    ) {
      throw createHttpError("Brand is invalid or inactive", 400);
    }

    if (
      categoriesProvided &&
      !(await validateCategories(categories, session))
    ) {
      throw createHttpError(
        "categories must contain valid active category IDs",
        400,
      );
    }

    if (
      attributesProvided &&
      !(await validateAttributeValues(attributes, session))
    ) {
      throw createHttpError(
        "attributes must contain valid ProductAttribute IDs",
        400,
      );
    }

    if (
      payload.status !== undefined &&
      !["DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"].includes(payload.status)
    ) {
      throw createHttpError("Product status is invalid", 400);
    }

    const update = {};
    const touchedVariantIds = new Set();
    const variantRecords = [];
    const inventoryRecords = [];
    const seenSkus = new Set();
    const seenBarcodes = new Set();
    const seenCombinationKeys = new Set();

    const existingVariants = await withSession(
      ProductVariant.find({ product: id, status: { $ne: "DELETED" } }),
      session,
    );

    const existingVariantById = new Map(
      existingVariants.map((variant) => [String(variant._id), variant]),
    );

    for (const variant of existingVariants) {
      if (variant.sku) seenSkus.add(String(variant.sku).trim().toUpperCase());
      if (variant.barcode)
        seenBarcodes.add(String(variant.barcode).trim().toUpperCase());
      if (variant.combinationKey)
        seenCombinationKeys.add(String(variant.combinationKey));
    }

    if (payload.name !== undefined) {
      update.name = payload.name.trim();
      update.slug = await generateUniqueProductSlug(payload.name, id, session);
    }
    if (payload.description !== undefined)
      update.description = payload.description?.trim?.() || "";
    if (payload.shortDescription !== undefined)
      update.shortDescription = payload.shortDescription?.trim?.() || "";
    if (payload.brand !== undefined) update.brand = payload.brand || null;
    if (categoriesProvided) update.categories = categories;
    if (attributesProvided) {
      update.attributes = attributes.map((item) => ({
        attribute: item.attribute,
        value: item.value,
        displayValue: item.displayValue || String(item.value || "").trim(),
      }));
    }
    if (payload.hasVariants !== undefined)
      update.hasVariants = parseBooleanInput(payload.hasVariants);
    if (payload.status !== undefined) update.status = payload.status;
    if (payload.isFeatured !== undefined)
      update.isFeatured = parseBooleanInput(payload.isFeatured);
    if (payload.freeDelivery !== undefined)
      update.freeDelivery = parseBooleanInput(payload.freeDelivery);
    if (payload.deliveryType !== undefined) {
      update.deliveryType = parseDeliveryType(payload.deliveryType, {
        required: true,
      });
    }
    if (collectionsProvided) update.collections = collectionIds;
    if (seoProvided) {
      update.seo = {
        title: seo?.title || "",
        description: seo?.description || "",
        keywords: Array.isArray(seo?.keywords) ? seo.keywords : [],
      };
    }
    if (metadataProvided) update.metadata = metadata || {};

    if (imagesProvided || uploadedProductImages.length) {
      const existingImages = imagesProvided
        ? imagesFromBody
        : normalizeUploadedImages(product.images || []);
      update.images = [...existingImages, ...uploadedProductImages];
    }

    if (variantsProvided) {
      if (!Array.isArray(variantsFromBody)) {
        throw createHttpError("variants must be an array", 400);
      }

      // Validate every discount before writing any prices on standalone MongoDB.
      const pendingPrices = variantsFromBody.map((input) => {
        const key = input?._id || input?.id || input?.variantId;
        return discountFields(input ?? {}, existingVariantById.get(String(key)));
      });
      for (const [variantIndex, variantInput] of variantsFromBody.entries()) {
        if (!variantInput || typeof variantInput !== "object") {
          throw createHttpError("Each variant must be an object", 400);
        }

        const variantId =
          variantInput._id || variantInput.id || variantInput.variantId || null;
        const existingVariant = variantId
          ? existingVariantById.get(String(variantId))
          : null;

        // Frontend forms can leak unsaved rows without IDs; skip those unless explicitly allowed.
        if (!existingVariant && !variantId && !allowNewVariants) {
          continue;
        }

        if (variantId && !existingVariant) {
          throw createHttpError(
            `Variant ${variantId} was not found for this product`,
            404,
          );
        }

        if (variantId && !mongoose.isValidObjectId(variantId)) {
          throw createHttpError(`Variant ${variantId} is invalid`, 400);
        }

        const variantStatus =
          variantInput.status !== undefined
            ? String(variantInput.status)
            : existingVariant
              ? existingVariant.status
              : "ACTIVE";

        if (!["ACTIVE", "INACTIVE", "DELETED"].includes(variantStatus)) {
          throw createHttpError("Variant status is invalid", 400);
        }

        if (existingVariant && variantStatus === "DELETED") {
          seenSkus.delete(String(existingVariant.sku).trim().toUpperCase());
          if (existingVariant.barcode)
            seenBarcodes.delete(
              String(existingVariant.barcode).trim().toUpperCase(),
            );
          if (existingVariant.combinationKey)
            seenCombinationKeys.delete(String(existingVariant.combinationKey));

          const deletedVariant = await withSession(
            ProductVariant.findByIdAndUpdate(
              existingVariant._id,
              { status: "DELETED", deletedAt: new Date() },
              { returnDocument: "after", runValidators: true },
            ),
            session,
          );

          variantRecords.push(deletedVariant);
          touchedVariantIds.add(String(existingVariant._id));
          continue;
        }

        const pricing = pendingPrices[variantIndex];
        if (existingVariant && pricing.sellingPrice !== undefined &&
            Object.keys(variantInput).every((key) => ["_id", "regularPrice", "discountPercentage", "saleStartsAt", "saleDurationDays"].includes(key))) {
          const saved = await withSession(ProductVariant.findByIdAndUpdate(
            existingVariant._id, pricing, { returnDocument: "after", runValidators: true },
          ), session);
          touchedVariantIds.add(String(saved._id));
          variantRecords.push(saved);
          continue;
        }

        const providedSku = normalizeProvidedSku(variantInput.sku);
        const isNewVariant = !existingVariant;
        const skuWasGenerated = isNewVariant && !providedSku;
        let normalizedSku = existingVariant ? existingVariant.sku : null;

        if (providedSku) {
          normalizedSku = providedSku;
        } else if (!existingVariant) {
          normalizedSku = await generateUniqueSku({
            productName: payload.name || product.name,
            variantName: variantInput.name || "",
            variantIndex,
            seenSkus,
            isTaken: async (candidate) => {
              const existing = await withSession(
                ProductVariant.exists({
                  sku: candidate,
                  status: { $ne: "DELETED" },
                }),
                session,
              );
              return Boolean(existing);
            },
          });
        }

        if (!normalizedSku) {
          throw createHttpError(
            "Each variant must include a valid sku or allow auto-generation",
            400,
          );
        }

        const skuTakenByAnother = await withSession(
          ProductVariant.exists({
            sku: normalizedSku,
            status: { $ne: "DELETED" },
            ...(existingVariant ? { _id: { $ne: existingVariant._id } } : {}),
          }),
          session,
        );

        if (skuTakenByAnother) {
          const err = new Error("A variant with this SKU already exists.");
          err.code = 11000;
          err.keyPattern = { sku: 1 };
          throw err;
        }

        if (
          existingVariant &&
          String(existingVariant.sku).trim().toUpperCase() !== normalizedSku &&
          seenSkus.has(normalizedSku)
        ) {
          const err = new Error("A variant with this SKU already exists.");
          err.code = 11000;
          err.keyPattern = { sku: 1 };
          throw err;
        }

        if (isNewVariant && !skuWasGenerated && seenSkus.has(normalizedSku)) {
          const err = new Error("A variant with this SKU already exists.");
          err.code = 11000;
          err.keyPattern = { sku: 1 };
          throw err;
        }

        const shouldGenerateBarcode =
          variantInput.barcode === undefined && isNewVariant;
        const barcodeWasGenerated = shouldGenerateBarcode;
        const providedBarcode =
          variantInput.barcode === undefined
            ? existingVariant
              ? existingVariant.barcode
              : null
            : normalizeProvidedBarcode(variantInput.barcode);

        let normalizedBarcode = providedBarcode;
        if (shouldGenerateBarcode && !normalizedBarcode) {
          normalizedBarcode = await generateUniqueBarcode({
            seenBarcodes,
            isTaken: async (candidate) => {
              const existing = await withSession(
                ProductVariant.exists({
                  barcode: candidate,
                  status: { $ne: "DELETED" },
                }),
                session,
              );
              return Boolean(existing);
            },
          });
        }

        if (normalizedBarcode) {
          const barcodeTakenByAnother = await withSession(
            ProductVariant.exists({
              barcode: normalizedBarcode,
              status: { $ne: "DELETED" },
              ...(existingVariant ? { _id: { $ne: existingVariant._id } } : {}),
            }),
            session,
          );

          if (barcodeTakenByAnother) {
            const err = new Error(
              "A variant with this barcode already exists.",
            );
            err.code = 11000;
            err.keyPattern = { barcode: 1 };
            throw err;
          }

          if (
            existingVariant &&
            existingVariant.barcode &&
            String(existingVariant.barcode).trim().toUpperCase() !==
              normalizedBarcode &&
            seenBarcodes.has(normalizedBarcode)
          ) {
            const err = new Error(
              "A variant with this barcode already exists.",
            );
            err.code = 11000;
            err.keyPattern = { barcode: 1 };
            throw err;
          }

          if (
            isNewVariant &&
            !barcodeWasGenerated &&
            seenBarcodes.has(normalizedBarcode)
          ) {
            const err = new Error(
              "A variant with this barcode already exists.",
            );
            err.code = 11000;
            err.keyPattern = { barcode: 1 };
            throw err;
          }
        }

        const sellingPrice =
          pricing.sellingPrice !== undefined ? pricing.sellingPrice :
          variantInput.sellingPrice !== undefined
            ? parseNonNegativeNumber(variantInput.sellingPrice, {
                fieldName: "sellingPrice",
                required: true,
              })
            : parseNonNegativeNumber(
                existingVariant ? existingVariant.sellingPrice : undefined,
                { fieldName: "sellingPrice", required: true },
              );

        const costPrice =
          variantInput.costPrice !== undefined
            ? parseNonNegativeNumber(variantInput.costPrice, {
                fieldName: "costPrice",
                required: false,
              })
            : parseNonNegativeNumber(
                existingVariant ? existingVariant.costPrice : 0,
                { fieldName: "costPrice", required: false },
              );

        const compareAtPrice =
          variantInput.compareAtPrice !== undefined
            ? parseNonNegativeNumber(variantInput.compareAtPrice, {
                fieldName: "compareAtPrice",
                required: false,
                allowNull: true,
              })
            : existingVariant
              ? existingVariant.compareAtPrice
              : null;

        const attributesInput =
          variantInput.attributes !== undefined
            ? variantInput.attributes
            : existingVariant
              ? (existingVariant.attributes || []).map((item) => ({
                  attribute: item.attribute,
                  option: item.option,
                }))
              : [];

        const normalizedVariantAttributes =
          await validateVariantAttributeSelections(
            Array.isArray(attributesInput) ? attributesInput : [],
            { session },
          );

        const combinationKey = buildVariantCombinationKey(
          normalizedVariantAttributes,
        );

        const combinationTakenByAnother = await withSession(
          ProductVariant.exists({
            product: id,
            combinationKey,
            status: { $ne: "DELETED" },
            ...(existingVariant ? { _id: { $ne: existingVariant._id } } : {}),
          }),
          session,
        );

        if (combinationTakenByAnother) {
          const err = new Error(
            "A variant with this attribute combination already exists for this product.",
          );
          err.code = 11000;
          err.keyPattern = { combinationKey: 1 };
          throw err;
        }

        const currentVariantCombination = existingVariant
          ? String(existingVariant.combinationKey || "")
          : "";
        if (
          currentVariantCombination !== combinationKey &&
          seenCombinationKeys.has(combinationKey)
        ) {
          const err = new Error(
            "A variant with this attribute combination already exists for this product.",
          );
          err.code = 11000;
          err.keyPattern = { combinationKey: 1 };
          throw err;
        }

        const uploadedVariantImagesForThisVariant =
          variantImageMap[variantIndex] || [];
        const imagesInPayload = variantInput.images !== undefined;
        const baseVariantImages = imagesInPayload
          ? normalizeUploadedImages(parseJsonInput(variantInput.images, []))
          : normalizeUploadedImages(
              existingVariant ? existingVariant.images : [],
            );

        const variantImages = [
          ...baseVariantImages,
          ...uploadedVariantImagesForThisVariant.map((file) => ({
            url: file.url,
            alt: file.alt || "",
            sortOrder: 0,
          })),
        ];

        const weight =
          variantInput.weight !== undefined
            ? parseNonNegativeNumber(variantInput.weight, {
                fieldName: "weight",
                required: false,
              })
            : parseNonNegativeNumber(
                existingVariant ? existingVariant.weight : 0,
                { fieldName: "weight", required: false },
              );

        const weightUnit =
          variantInput.weightUnit !== undefined
            ? variantInput.weightUnit
            : existingVariant
              ? existingVariant.weightUnit
              : "kg";
        if (!["g", "kg", "lb"].includes(weightUnit)) {
          throw createHttpError("weightUnit is invalid", 400);
        }

        let savedVariant;

        if (existingVariant) {
          const updateVariantPayload = {
            sku: normalizedSku,
            barcode: normalizedBarcode,
            name: (variantInput.name !== undefined
              ? variantInput.name
              : existingVariant.name || `${product.name} - ${normalizedSku}`
            ).trim(),
            attributes: normalizedVariantAttributes.map((item) => ({
              attribute: item.attribute,
              option: item.option,
            })),
            combinationKey,
            costPrice,
            sellingPrice,
            compareAtPrice,
            ...pricing,
            weight,
            weightUnit,
            images: variantImages,
            status: variantStatus,
            metadata:
              variantInput.metadata !== undefined
                ? variantInput.metadata
                : existingVariant.metadata || {},
          };

          savedVariant = await withSession(
            ProductVariant.findByIdAndUpdate(
              existingVariant._id,
              updateVariantPayload,
              {
                returnDocument: "after",
                runValidators: true,
              },
            ),
            session,
          );
        } else {
          const createdVariantList = await ProductVariant.create(
            [
              {
                product: id,
                sku: normalizedSku,
                barcode: normalizedBarcode,
                name: (
                  variantInput.name ||
                  `${payload.name || product.name} - ${normalizedSku}`
                ).trim(),
                attributes: normalizedVariantAttributes.map((item) => ({
                  attribute: item.attribute,
                  option: item.option,
                })),
                combinationKey,
                costPrice,
                sellingPrice,
                compareAtPrice,
                ...pricing,
                weight,
                weightUnit,
                images: variantImages,
                status: variantStatus,
                metadata: variantInput.metadata || {},
              },
            ],
            { session },
          );

          savedVariant = Array.isArray(createdVariantList)
            ? createdVariantList[0]
            : createdVariantList;
        }

        seenSkus.add(normalizedSku);
        if (normalizedBarcode) seenBarcodes.add(normalizedBarcode);
        seenCombinationKeys.add(combinationKey);

        touchedVariantIds.add(String(savedVariant._id));
        variantRecords.push(savedVariant);

        const warehouseStocks = Array.isArray(variantInput.warehouses)
          ? variantInput.warehouses
          : Array.isArray(payload.warehouses)
            ? payload.warehouses
            : undefined;

        if (warehouseStocks !== undefined) {
          if (!Array.isArray(warehouseStocks) || warehouseStocks.length === 0) {
            throw createHttpError(
              `Variant ${savedVariant.sku} must include warehouse stock information`,
              400,
            );
          }

          const seenWarehouseIds = new Set();

          for (const stock of warehouseStocks) {
            if (
              !stock ||
              !stock.warehouse ||
              !mongoose.isValidObjectId(stock.warehouse)
            ) {
              throw createHttpError(
                `Variant ${savedVariant.sku} has an invalid warehouse ID`,
                400,
              );
            }

            const warehouseId = String(stock.warehouse);
            if (seenWarehouseIds.has(warehouseId)) {
              throw createHttpError(
                `Variant ${savedVariant.sku} contains duplicate warehouse allocations`,
                400,
              );
            }
            seenWarehouseIds.add(warehouseId);

            const warehouseExists = await withSession(
              Warehouse.exists({
                _id: stock.warehouse,
                status: { $ne: "DELETED" },
              }),
              session,
            );

            if (!warehouseExists) {
              throw createHttpError(
                `Warehouse ${stock.warehouse} was not found`,
                400,
              );
            }

            const userCanAccessWarehouse = await hasWarehouseAccessForUser({
              user: req.user,
              warehouseId: stock.warehouse,
              session,
            });

            if (!userCanAccessWarehouse) {
              throw createHttpError(
                `You are not authorized to manage inventory for warehouse ${stock.warehouse}`,
                403,
              );
            }

            const quantity = parseNonNegativeNumber(stock.quantity, {
              fieldName: "quantity",
              required: true,
            });

            const unitCost = parseNonNegativeNumber(stock.unitCost, {
              fieldName: "unitCost",
              required: false,
            });

            const reservedQuantity = parseNonNegativeNumber(
              stock.reservedQuantity,
              {
                fieldName: "reservedQuantity",
                required: false,
              },
            );

            if (reservedQuantity > quantity) {
              throw createHttpError(
                `Variant ${savedVariant.sku} reservedQuantity cannot exceed quantity`,
                400,
              );
            }

            const result = await inventoryService.initializeOpeningBalance({
              variant: savedVariant._id,
              warehouse: stock.warehouse,
              product: id,
              quantity,
              unitCost,
              reason:
                stock.reason || "Inventory update from product update API",
              referenceType: stock.referenceType || "PRODUCT_SETUP",
              referenceId: stock.referenceId || id,
              performedBy: req.user._id,
              notes: stock.notes || "Inventory synced from product update",
              metadata: { source: "product_update", ...(stock.metadata || {}) },
              reservedQuantity,
              session,
            });

            inventoryRecords.push({
              variantId: savedVariant._id,
              warehouseId: stock.warehouse,
              balance: result.balance,
              transaction: result.transaction,
            });
          }
        }
      }

      if (removeMissingVariants) {
        const variantsToDelete = existingVariants.filter(
          (variant) => !touchedVariantIds.has(String(variant._id)),
        );
        if (variantsToDelete.length) {
          await withSession(
            ProductVariant.updateMany(
              { _id: { $in: variantsToDelete.map((variant) => variant._id) } },
              { status: "DELETED", deletedAt: new Date() },
            ),
            session,
          );
        }
      }
    }

    const updatedProduct = Object.keys(update).length
      ? await withSession(
          Product.findByIdAndUpdate(id, update, {
            returnDocument: "after",
            runValidators: true,
          })
            .populate("brand", "name slug")
            .populate("categories", "name slug")
            .populate("collections", "name key"),
          session,
        )
      : await withSession(
          Product.findById(id)
            .populate("brand", "name slug")
            .populate("categories", "name slug")
            .populate("collections", "name key"),
          session,
        );

    if (session.inTransaction()) {
      await session.commitTransaction();
    }

    const responseVariants = await ProductVariant.find({
      product: id,
      status: { $ne: "DELETED" },
    })
      .sort({ createdAt: -1 })
      .lean();

    return res.status(200).json({
      message: "Product updated successfully",
      product: updatedProduct,
      variants: responseVariants,
      inventory: inventoryRecords,
      updatedVariantsCount: variantRecords.length,
    });
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    console.error("Update product error:", error);

    if (error.code === 11000) {
      const conflict = getDuplicateConflictMessage(error);
      return res.status(409).json({
        message: conflict.message,
        field: conflict.field,
        type: conflict.type,
      });
    }

    if (error && error.statusCode) {
      return res
        .status(error.statusCode)
        .json({ message: error.message || "Request is invalid" });
    }

    return res
      .status(500)
      .json({ message: error.message || "Internal server error" });
  } finally {
    await session.endSession();
  }
}

async function softDeleteProduct(req, res) {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ message: "Product ID must be valid" });
    }

    const product = await Product.findById(id);
    if (!product) {
      return res.status(404).json({ message: "Product not found" });
    }

    if (product.status === "DELETED") {
      return res.status(400).json({ message: "Product is already deleted" });
    }

    product.status = "DELETED";
    product.deletedAt = new Date();
    await product.save();

    await ProductVariant.updateMany(
      { product: id },
      { status: "DELETED", deletedAt: new Date() },
    );

    return res.status(200).json({
      message: "Product deleted successfully",
      product,
    });
  } catch (error) {
    console.error("Soft delete product error:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
}

async function createProductWithInventory(req, res) {
  const session = await mongoose.startSession();
  const canUseTransactions = await supportsMongoTransactions();

  try {
    const rawPayload =
      req.body && (req.body.product || req.body.productData || req.body);
    const parsedProductData = parseJsonInput(
      rawPayload && rawPayload.product ? rawPayload.product : rawPayload,
      {},
    );
    const payload =
      parsedProductData && Object.keys(parsedProductData).length
        ? parsedProductData
        : rawPayload || {};
    const uploadedProductImages = await uploadFilesForRequest(
      collectProductUploadFiles(req.files || {}),
      "products",
    );
    const variantUploadFiles = collectVariantUploadFiles(req.files || {});
    const indexedVariantFiles =
      normalizeIndexedUploadedFiles(variantUploadFiles);
    const uploadedVariantImages = await Promise.all(
      Object.keys(indexedVariantFiles)
        .sort((a, b) => Number(a) - Number(b))
        .map(async (index) => {
          const files = await uploadFilesForRequest(
            indexedVariantFiles[index],
            "product-variants",
          );
          return { index: Number(index), files };
        }),
    );
    const variantImageMap = Object.fromEntries(
      uploadedVariantImages.map((entry) => [entry.index, entry.files]),
    );
    const variantsFromBody = Array.isArray(
      parseJsonInput(req.body.variants, []),
    )
      ? parseJsonInput(req.body.variants, [])
      : Array.isArray(payload.variants)
        ? payload.variants
        : [];
    const imagesFromBody = normalizeUploadedImages(
      parseJsonInput(payload.images, []),
    );
    const productData = {
      ...payload,
      variants: variantsFromBody,
      images: [...imagesFromBody, ...uploadedProductImages],
    };
    const variantItems = Array.isArray(productData.variants)
      ? productData.variants
      : [];

    if (
      !productData ||
      !productData.name ||
      typeof productData.name !== "string" ||
      !productData.name.trim()
    ) {
      return res.status(400).json({ message: "Product name is required" });
    }

    const providedSkus = [];
    const providedBarcodes = [];
    const seenProvidedSkus = new Set();
    const seenProvidedBarcodes = new Set();

    const variantPrices = [];
    for (const variantInput of variantItems) {
      if (!variantInput || typeof variantInput !== "object") {
        return res
          .status(400)
          .json({ message: "Each variant must be an object" });
      }

      variantPrices.push(discountFields(variantInput));
      const normalizedSku = normalizeProvidedSku(variantInput.sku);
      if (normalizedSku) {
        if (seenProvidedSkus.has(normalizedSku)) {
          return res.status(409).json({
            message: "A variant with this SKU already exists.",
            field: "sku",
            type: "variant",
          });
        }
        seenProvidedSkus.add(normalizedSku);
        providedSkus.push(normalizedSku);
      }

      const normalizedBarcode = normalizeProvidedBarcode(variantInput.barcode);
      if (normalizedBarcode) {
        if (seenProvidedBarcodes.has(normalizedBarcode)) {
          return res.status(409).json({
            message: "A variant with this barcode already exists.",
            field: "barcode",
            type: "variant",
          });
        }
        seenProvidedBarcodes.add(normalizedBarcode);
        providedBarcodes.push(normalizedBarcode);
      }
    }

    const normalizedProduct = {
      name: productData.name,
      description: productData.description || "",
      shortDescription: productData.shortDescription || "",
      brand: productData.brand || null,
      deliveryType: parseDeliveryType(productData.deliveryType),
      freeDelivery: parseBooleanInput(productData.freeDelivery),
      categories: normalizeObjectIdList(productData.categories),
      attributes: Array.isArray(productData.attributes)
        ? productData.attributes
        : [],
      hasVariants: Boolean(productData.hasVariants || variantItems.length > 1),
      status: productData.status || "DRAFT",
      isFeatured: Boolean(productData.isFeatured),
      seo: productData.seo || {},
      metadata: productData.metadata || {},
      images: normalizeUploadedImages(productData.images || []),
    };

    if (
      normalizedProduct.status &&
      !["DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"].includes(
        normalizedProduct.status,
      )
    ) {
      return res.status(400).json({ message: "Product status is invalid" });
    }

    try {
      normalizedProduct.collections = await resolveCollectionIds(productData.collections);
    } catch (collectionError) {
      if (collectionError instanceof CollectionInputError) {
        return res.status(collectionError.statusCode).json({ message: collectionError.message });
      }
      throw collectionError;
    }

    let createdProduct;
    const createdVariants = [];
    const inventoryRecords = [];
    const seenSkus = new Set();
    const seenBarcodes = new Set();
    const seenCombinationKeys = new Set();

    if (canUseTransactions) {
      await session.startTransaction();
    } else {
      console.warn(
        "createProductWithInventory: Mongo deployment does not support transactions; running without atomic transaction.",
      );
    }

    if (!(await validateBrand(normalizedProduct.brand, session))) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }
      return res.status(400).json({ message: "Brand is invalid or inactive" });
    }

    if (!(await validateCategories(normalizedProduct.categories, session))) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }
      return res
        .status(400)
        .json({ message: "categories must contain valid active category IDs" });
    }

    if (
      !(await validateAttributeValues(normalizedProduct.attributes, session))
    ) {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }
      return res
        .status(400)
        .json({
          message: "attributes must contain valid ProductAttribute IDs",
        });
    }

    if (providedSkus.length) {
      const existingSkuVariant = await withSession(
        ProductVariant.findOne({
          sku: { $in: providedSkus },
        })
          .select("sku")
          .lean(),
        session,
      );

      if (existingSkuVariant) {
        return res.status(409).json({
          message: "A variant with this SKU already exists.",
          field: "sku",
          type: "variant",
        });
      }
    }

    if (providedBarcodes.length) {
      const existingBarcodeVariant = await withSession(
        ProductVariant.findOne({
          barcode: { $in: providedBarcodes },
        })
          .select("barcode")
          .lean(),
        session,
      );

      if (existingBarcodeVariant) {
        return res.status(409).json({
          message: "A variant with this barcode already exists.",
          field: "barcode",
          type: "variant",
        });
      }
    }

    const uniqueProductSlug = await generateUniqueProductSlug(
      normalizedProduct.name,
      null,
      session,
    );

    createdProduct = await Product.create(
      [
        {
          name: normalizedProduct.name.trim(),
          slug: uniqueProductSlug,
          description: normalizedProduct.description?.trim?.() || "",
          shortDescription: normalizedProduct.shortDescription?.trim?.() || "",
          brand: normalizedProduct.brand || null,
          categories: normalizedProduct.categories,
          collections: normalizedProduct.collections,
          attributes: normalizedProduct.attributes.map((item) => ({
            attribute: item.attribute,
            value: item.value,
            displayValue: item.displayValue || String(item.value || "").trim(),
          })),
          images: normalizedProduct.images,
          hasVariants: normalizedProduct.hasVariants,
          status: normalizedProduct.status,
          isFeatured: normalizedProduct.isFeatured,
          deliveryType: normalizedProduct.deliveryType,
          freeDelivery: normalizedProduct.freeDelivery,
          seo: {
            title: normalizedProduct.seo?.title || "",
            description: normalizedProduct.seo?.description || "",
            keywords: Array.isArray(normalizedProduct.seo?.keywords)
              ? normalizedProduct.seo.keywords
              : [],
          },
          metadata: normalizedProduct.metadata || {},
        },
      ],
      { session },
    );

    createdProduct = Array.isArray(createdProduct)
      ? createdProduct[0]
      : createdProduct;

    for (const [variantIndex, variantInput] of variantItems.entries()) {
      if (!variantInput || typeof variantInput !== "object") {
        throw createHttpError("Each variant must be an object", 400);
      }

      const providedSku = normalizeProvidedSku(variantInput.sku);
      let normalizedSku = providedSku;

      if (normalizedSku) {
        if (seenSkus.has(normalizedSku)) {
          const err = new Error("A variant with this SKU already exists.");
          err.code = 11000;
          err.keyPattern = { sku: 1 };
          throw err;
        }

        const existingSkuVariant = await withSession(
          ProductVariant.exists({ sku: normalizedSku }),
          session,
        );

        if (existingSkuVariant) {
          const err = new Error("A variant with this SKU already exists.");
          err.code = 11000;
          err.keyPattern = { sku: 1 };
          throw err;
        }

        seenSkus.add(normalizedSku);
      } else {
        normalizedSku = await generateUniqueSku({
          productName: normalizedProduct.name,
          variantName: variantInput.name || "",
          variantIndex,
          seenSkus,
          isTaken: async (candidate) => {
            const existing = await withSession(
              ProductVariant.exists({ sku: candidate }),
              session,
            );
            return Boolean(existing);
          },
        });
      }

      const providedBarcode = normalizeProvidedBarcode(variantInput.barcode);
      let normalizedBarcode = providedBarcode;

      if (normalizedBarcode) {
        if (seenBarcodes.has(normalizedBarcode)) {
          const err = new Error("A variant with this barcode already exists.");
          err.code = 11000;
          err.keyPattern = { barcode: 1 };
          throw err;
        }

        const existingBarcodeVariant = await withSession(
          ProductVariant.exists({ barcode: normalizedBarcode }),
          session,
        );

        if (existingBarcodeVariant) {
          const err = new Error("A variant with this barcode already exists.");
          err.code = 11000;
          err.keyPattern = { barcode: 1 };
          throw err;
        }

        seenBarcodes.add(normalizedBarcode);
      } else {
        normalizedBarcode = await generateUniqueBarcode({
          seenBarcodes,
          isTaken: async (candidate) => {
            const existing = await withSession(
              ProductVariant.exists({ barcode: candidate }),
              session,
            );
            return Boolean(existing);
          },
        });
      }

      const pricing = variantPrices[variantIndex];
      const sellingPrice = parseNonNegativeNumber(pricing.sellingPrice ?? variantInput.sellingPrice, {
        fieldName: "sellingPrice",
        required: true,
      });

      const costPrice = parseNonNegativeNumber(variantInput.costPrice, {
        fieldName: "costPrice",
        required: false,
      });

      const compareAtPrice = parseNonNegativeNumber(
        variantInput.compareAtPrice,
        {
          fieldName: "compareAtPrice",
          required: false,
          allowNull: true,
        },
      );

      const normalizedVariantAttributes =
        await validateVariantAttributeSelections(
          Array.isArray(variantInput.attributes) ? variantInput.attributes : [],
          { session },
        );

      const combinationKey = buildVariantCombinationKey(
        normalizedVariantAttributes,
      );

      if (seenCombinationKeys.has(combinationKey)) {
        const err = new Error(
          "A variant with this attribute combination already exists for this product.",
        );
        err.code = 11000;
        err.keyPattern = { combinationKey: 1 };
        throw err;
      }

      const existingCombination = await withSession(
        ProductVariant.exists({
          product: createdProduct._id,
          combinationKey,
          status: { $ne: "DELETED" },
        }),
        session,
      );

      if (existingCombination) {
        const err = new Error(
          "A variant with this attribute combination already exists for this product.",
        );
        err.code = 11000;
        err.keyPattern = { combinationKey: 1 };
        throw err;
      }

      seenCombinationKeys.add(combinationKey);

      const uploadedVariantImagesForThisVariant =
        variantImageMap[variantIndex] || [];
      const variantImages = [
        ...normalizeUploadedImages(variantInput.images || []),
        ...uploadedVariantImagesForThisVariant.map((file) => ({
          url: file.url,
          alt: file.alt || "",
          sortOrder: 0,
        })),
      ];

      const weight = parseNonNegativeNumber(variantInput.weight, {
        fieldName: "weight",
        required: false,
      });

      const weightUnit = variantInput.weightUnit || "kg";
      if (!["g", "kg", "lb"].includes(weightUnit)) {
        throw createHttpError("weightUnit is invalid", 400);
      }

      const createdVariantList = await ProductVariant.create(
        [
          {
            product: createdProduct._id,
            sku: normalizedSku,
            barcode: normalizedBarcode,
            name: (
              variantInput.name || `${createdProduct.name} - ${normalizedSku}`
            ).trim(),
            attributes: normalizedVariantAttributes.map((item) => ({
              attribute: item.attribute,
              option: item.option,
            })),
            combinationKey,
            costPrice,
            sellingPrice,
            compareAtPrice,
            ...pricing,
            weight,
            weightUnit,
            images: variantImages,
            status: variantInput.status || "ACTIVE",
            metadata: variantInput.metadata || {},
          },
        ],
        { session },
      );

      const createdVariant = Array.isArray(createdVariantList)
        ? createdVariantList[0]
        : createdVariantList;
      createdVariants.push(createdVariant);

      const warehouseStocks =
        Array.isArray(variantInput.warehouses) && variantInput.warehouses.length
          ? variantInput.warehouses
          : Array.isArray(productData.warehouses) &&
              productData.warehouses.length
            ? productData.warehouses
            : [];

      const seenWarehouseIds = new Set();

      for (const stock of warehouseStocks) {
        if (
          !stock ||
          !stock.warehouse ||
          !mongoose.isValidObjectId(stock.warehouse)
        ) {
          throw createHttpError(
            `Variant ${createdVariant.sku} has an invalid warehouse ID`,
            400,
          );
        }

        const warehouseId = String(stock.warehouse);
        if (seenWarehouseIds.has(warehouseId)) {
          throw createHttpError(
            `Variant ${createdVariant.sku} contains duplicate warehouse allocations`,
            400,
          );
        }
        seenWarehouseIds.add(warehouseId);

        const warehouseExists = await withSession(
          Warehouse.exists({
            _id: stock.warehouse,
            status: { $ne: "DELETED" },
          }),
          session,
        );
        if (!warehouseExists) {
          throw createHttpError(
            `Warehouse ${stock.warehouse} was not found`,
            400,
          );
        }

        const userCanAccessWarehouse = await hasWarehouseAccessForUser({
          user: req.user,
          warehouseId: stock.warehouse,
          session,
        });

        if (!userCanAccessWarehouse) {
          if (session.inTransaction()) {
            await session.abortTransaction();
          }
          return res
            .status(403)
            .json({
              message: `You are not authorized to manage inventory for warehouse ${stock.warehouse}`,
            });
        }

        const quantity = parseNonNegativeNumber(stock.quantity, {
          fieldName: "quantity",
          required: true,
        });

        const unitCost = parseNonNegativeNumber(stock.unitCost, {
          fieldName: "unitCost",
          required: false,
        });

        const reservedQuantity = parseNonNegativeNumber(
          stock.reservedQuantity,
          {
            fieldName: "reservedQuantity",
            required: false,
          },
        );

        if (reservedQuantity > quantity) {
          throw createHttpError(
            `Variant ${createdVariant.sku} reservedQuantity cannot exceed quantity`,
            400,
          );
        }

        const result = await inventoryService.initializeOpeningBalance({
          variant: createdVariant._id,
          warehouse: stock.warehouse,
          product: createdProduct._id,
          quantity,
          unitCost,
          reason: stock.reason || "Initial stock setup",
          referenceType: stock.referenceType || "PRODUCT_SETUP",
          referenceId: stock.referenceId || createdProduct._id,
          performedBy: req.user._id,
          notes: stock.notes || "Initial inventory created with product setup",
          metadata: { source: "product_full_setup", ...(stock.metadata || {}) },
          reservedQuantity,
          session,
        });

        inventoryRecords.push({
          variantId: createdVariant._id,
          warehouseId: stock.warehouse,
          balance: result.balance,
          transaction: result.transaction,
        });
      }
    }

    if (session.inTransaction()) {
      await session.commitTransaction();
    }

    const successMessage = createdVariants.length
      ? "Product, variants, and warehouse stock created successfully"
      : "Product created successfully";

    return res.status(201).json({
      message: successMessage,
      product: createdProduct,
      variants: createdVariants,
      inventory: inventoryRecords,
    });
  } catch (error) {
    if (session.inTransaction()) {
      await session.abortTransaction();
    }

    if (error && error.code === 11000) {
      const conflict = getDuplicateConflictMessage(error);
      return res.status(409).json({
        message: conflict.message,
        field: conflict.field,
        type: conflict.type,
      });
    }

    if (error && error.statusCode) {
      return res
        .status(error.statusCode)
        .json({ message: error.message || "Request is invalid" });
    }

    console.error("Create product with inventory error:", error);
    return res
      .status(500)
      .json({ message: error.message || "Internal server error" });
  } finally {
    await session.endSession();
  }
}

module.exports = {
  listProducts,
  getFeaturedProducts,
  getStorefrontProducts,
  getStorefrontProductById,
  createProduct,
  getProduct,
  updateProduct,
  softDeleteProduct,
  createProductWithInventory,
};
