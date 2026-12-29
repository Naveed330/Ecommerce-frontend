const mongoose = require('mongoose');

const LandingSection = require('../models/LandingSection');
const Category = require('../models/Category');
const ProductCollection = require('../models/ProductCollection');
const { ensureDefaultCollections } = require('../services/productCollectionService');
const {
  SECTION_TYPES,
  PRODUCT_SOURCE_MODES,
  HERO_PLACEMENTS,
  HERO_TEXT_THEMES,
  HERO_TEXT_ALIGNS,
  HERO_LAYOUTS,
} = require('../models/LandingSection');
const { uploadFile, deleteFile } = require('../services/fileUploadService');
const { resolveProductSource } = require('../services/storeProductService');
const {
  resolveHeroPlacements,
  materializeHeroPlacements,
  defaultPlacementFor,
  assertHeroLimits,
  isHeroItemLive,
} = require('../services/heroBannerService');

const UPLOAD_FOLDER = 'site-settings/landing-page';
const ITEM_ASSETS = [
  { field: 'image', remove: 'removeImage' },
  { field: 'mobileImage', remove: 'removeMobileImage' },
  { field: 'secondaryImage', remove: 'removeSecondaryImage' },
  { field: 'logo', remove: 'removeLogo' },
  { field: 'backgroundVideo', remove: 'removeBackgroundVideo' },
];
const HERO_ONLY_FIELDS = ['placement', 'textTheme', 'textAlign', 'overlayOpacity', 'startsAt', 'endsAt'];
const ASSET_KEYS_SELECT = ITEM_ASSETS.map(({ field }) => `+items.${field}Key`).join(' ');
const PRODUCT_SECTION_TYPES = new Set(['PRODUCT_CAROUSEL', 'DEAL_COUNTDOWN']);

const SECTION_TEXT_FIELDS = ['name', 'title', 'titleAr', 'subtitle', 'subtitleAr'];
const ITEM_TEXT_FIELDS = [
  'title', 'titleAr',
  'subtitle', 'subtitleAr',
  'description', 'descriptionAr',
  'badge', 'badgeAr',
  'tagline', 'taglineAr',
  'buttonLabel', 'buttonLabelAr',
  'altText', 'altTextAr',
];
const MAX_TEXT_LENGTH = 2000;
const SAFE_LINK_PATTERN = /^(\/|#|https?:\/\/|mailto:|tel:)/i;

class ValidationError extends Error {}

function sanitizeText(value) {
  if (value === undefined || value === null) return '';
  return String(value).trim().slice(0, MAX_TEXT_LENGTH);
}

function sanitizeLink(value, field) {
  const link = sanitizeText(value);
  if (link && !SAFE_LINK_PATTERN.test(link)) {
    throw new ValidationError(`${field} must start with /, #, http(s)://, mailto: or tel:`);
  }
  return link;
}

function parseBoolean(value) {
  if (typeof value === 'boolean') return value;
  return ['true', '1', 'on', 'yes'].includes(String(value).trim().toLowerCase());
}

function parseJsonField(value) {
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch (_error) {
    return value;
  }
}

function optionalObjectId(value, field) {
  const id = String(value?._id || value || '').trim();
  if (!id || id === 'null') return null;
  if (!mongoose.isValidObjectId(id)) throw new ValidationError(`${field} must be a valid ID`);
  return id;
}

function optionalDate(value, field) {
  if (value === undefined) return undefined;
  if (value === null || value === '' || value === 'null') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new ValidationError(`${field} must be a valid date`);
  return date;
}

function pickEnum(value, allowed, field) {
  const normalized = String(value).trim().toUpperCase();
  if (!allowed.includes(normalized)) throw new ValidationError(`${field} must be one of ${allowed.join(', ')}`);
  return normalized;
}

function applyHeroSettings(section, rawSettings) {
  const settings = parseJsonField(rawSettings);
  if (settings === undefined || settings === null) return;
  if (section.type !== 'HERO_GRID') throw new ValidationError('heroSettings is only supported by hero grids');
  if (typeof settings !== 'object' || Array.isArray(settings)) throw new ValidationError('heroSettings must be an object');

  const current = section.heroSettings?.toObject ? section.heroSettings.toObject() : (section.heroSettings || {});
  const next = { layout: 'GRID', autoplay: true, intervalSeconds: 6, ...current };
  if (settings.layout !== undefined) next.layout = pickEnum(settings.layout, HERO_LAYOUTS, 'heroSettings.layout');
  if (settings.autoplay !== undefined) {
    if (typeof settings.autoplay !== 'boolean') throw new ValidationError('heroSettings.autoplay must be a boolean');
    next.autoplay = settings.autoplay;
  }
  if (settings.intervalSeconds !== undefined) {
    const seconds = Number(settings.intervalSeconds);
    if (!Number.isInteger(seconds) || seconds < 3 || seconds > 20) {
      throw new ValidationError('heroSettings.intervalSeconds must be a whole number between 3 and 20');
    }
    next.intervalSeconds = seconds;
  }
  section.heroSettings = next;
}

function applySectionFields(section, body) {
  SECTION_TEXT_FIELDS.forEach((field) => {
    if (body[field] !== undefined) section[field] = sanitizeText(body[field]);
  });
  if (body.viewAllUrl !== undefined) section.viewAllUrl = sanitizeLink(body.viewAllUrl, 'viewAllUrl');
  if (body.layout !== undefined) {
    if (!['carousel', 'grid'].includes(body.layout)) throw new ValidationError('layout must be carousel or grid');
    section.layout = body.layout;
  }
  if (body.isActive !== undefined) section.isActive = parseBoolean(body.isActive);
  if (body.standaloneHero !== undefined) {
    if (section.type !== 'HERO_GRID') throw new ValidationError('standaloneHero is only supported by hero grids');
    if (typeof body.standaloneHero !== 'boolean') throw new ValidationError('standaloneHero must be a boolean');
    section.standaloneHero = body.standaloneHero;
  }
  applyHeroSettings(section, body.heroSettings);
  if (body.sortOrder !== undefined) {
    const sortOrder = Number(body.sortOrder);
    if (!Number.isFinite(sortOrder)) throw new ValidationError('sortOrder must be a number');
    section.sortOrder = sortOrder;
  }
  if (body.dealEndsAt !== undefined) {
    if (!body.dealEndsAt) {
      section.dealEndsAt = null;
    } else {
      const date = new Date(body.dealEndsAt);
      if (Number.isNaN(date.getTime())) throw new ValidationError('dealEndsAt must be a valid date');
      section.dealEndsAt = date;
    }
  }

  const source = parseJsonField(body.productSource);
  if (source !== undefined && source !== null) {
    if (typeof source !== 'object') throw new ValidationError('productSource must be an object');
    const current = section.productSource?.toObject ? section.productSource.toObject() : (section.productSource || {});
    const mode = source.mode ?? current.mode ?? 'NEWEST';
    if (!PRODUCT_SOURCE_MODES.includes(mode)) {
      throw new ValidationError(`productSource.mode must be one of ${PRODUCT_SOURCE_MODES.join(', ')}`);
    }
    const limit = source.limit === undefined ? (current.limit ?? 10) : Number(source.limit);
    if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new ValidationError('productSource.limit must be an integer between 1 and 50');
    }
    const products = source.products === undefined
      ? (current.products || [])
      : (Array.isArray(source.products) ? source.products : []).map((id) => optionalObjectId(id, 'productSource.products'));
    section.productSource = {
      mode,
      limit,
      category: source.category === undefined ? current.category : optionalObjectId(source.category, 'productSource.category'),
      brand: source.brand === undefined ? current.brand : optionalObjectId(source.brand, 'productSource.brand'),
      productCollection: source.productCollection === undefined
        ? current.productCollection
        : optionalObjectId(source.productCollection, 'productSource.productCollection'),
      products: products.filter(Boolean),
    };
  }
}

function applyItemFields(item, body, sectionType) {
  ITEM_TEXT_FIELDS.forEach((field) => {
    if (body[field] !== undefined) item[field] = sanitizeText(body[field]);
  });
  if (body.linkUrl !== undefined) item.linkUrl = sanitizeLink(body.linkUrl, 'linkUrl');
  if (body.isActive !== undefined) item.isActive = parseBoolean(body.isActive);
  if (body.category !== undefined) item.category = optionalObjectId(body.category, 'category');
  if (body.rating !== undefined) {
    if (body.rating === '' || body.rating === null) {
      item.rating = null;
    } else {
      const rating = Number(body.rating);
      if (!Number.isFinite(rating) || rating < 0 || rating > 5) throw new ValidationError('rating must be between 0 and 5');
      item.rating = rating;
    }
  }

  const heroFieldSent = HERO_ONLY_FIELDS.find((field) => body[field] !== undefined);
  if (heroFieldSent && sectionType !== 'HERO_GRID') {
    throw new ValidationError(`${heroFieldSent} is only supported by hero banners`);
  }
  if (sectionType === 'HERO_GRID') {
    if (body.placement !== undefined) item.placement = pickEnum(body.placement, HERO_PLACEMENTS, 'placement');
    if (body.textTheme !== undefined) item.textTheme = pickEnum(body.textTheme, HERO_TEXT_THEMES, 'textTheme');
    if (body.textAlign !== undefined) item.textAlign = pickEnum(body.textAlign, HERO_TEXT_ALIGNS, 'textAlign');
    if (body.overlayOpacity !== undefined) {
      const overlay = Number(body.overlayOpacity);
      if (!Number.isFinite(overlay) || overlay < 0 || overlay > 80) {
        throw new ValidationError('overlayOpacity must be between 0 and 80');
      }
      item.overlayOpacity = Math.round(overlay);
    }
    const startsAt = optionalDate(body.startsAt, 'startsAt');
    const endsAt = optionalDate(body.endsAt, 'endsAt');
    if (startsAt !== undefined) item.startsAt = startsAt;
    if (endsAt !== undefined) item.endsAt = endsAt;
    if (item.startsAt && item.endsAt && item.endsAt <= item.startsAt) {
      throw new ValidationError('endsAt must be after startsAt');
    }
  }
  // Seeded/default items may point at bundled storefront media instead of uploads.
  ITEM_ASSETS.forEach(({ field }) => {
    if (body[`${field}Url`] !== undefined && !item[`${field}Key`]) {
      const url = sanitizeText(body[`${field}Url`]);
      if (url && !/^(\/(?!\/)|https?:\/\/)/i.test(url)) {
        throw new ValidationError(`${field}Url must start with / or http(s)://`);
      }
      item[`${field}Url`] = url || null;
    }
  });
}

function getUploadedFile(req, field) {
  return req.files?.[field]?.[0] || null;
}

function validateImageFile(file) {
  if (file && !String(file.mimetype || '').startsWith('image/')) {
    throw new ValidationError('Only image uploads are allowed');
  }
}

function validateItemUploads(req, section) {
  ITEM_ASSETS.forEach(({ field }) => {
    const file = getUploadedFile(req, field);
    if (field === 'backgroundVideo') {
      if (file && !['video/mp4', 'video/webm'].includes(file.mimetype)) {
        throw new ValidationError('Background video must be MP4 or WebM');
      }
    } else {
      validateImageFile(file);
    }
  });
  if (section.type !== 'HERO_GRID') {
    if (getUploadedFile(req, 'backgroundVideo') || req.body.backgroundVideoUrl) {
      throw new ValidationError('Background video is only supported by hero banners');
    }
    if (getUploadedFile(req, 'mobileImage') || req.body.mobileImageUrl) {
      throw new ValidationError('Mobile images are only supported by hero banners');
    }
  }
}

async function applyItemAssets(req, item, uploaded, replacedKeys = []) {
  for (const { field, remove } of ITEM_ASSETS) {
    const file = getUploadedFile(req, field);
    if (file) {
      const asset = await uploadFile(file, UPLOAD_FOLDER);
      uploaded.push(asset.key);
      replacedKeys.push(item[`${field}Key`]);
      item[`${field}Url`] = asset.url;
      item[`${field}Key`] = asset.key;
    } else if (parseBoolean(req.body[remove])) {
      replacedKeys.push(item[`${field}Key`]);
      item[`${field}Url`] = null;
      item[`${field}Key`] = null;
    }
  }
}

const itemAssetKeys = (item) => ITEM_ASSETS.map(({ field }) => item[`${field}Key`]);

function handleError(res, error, context) {
  if (error instanceof ValidationError || error?.name === 'ValidationError' || error?.name === 'CastError') {
    return res.status(400).json({ message: error.message });
  }
  console.error(`${context} error:`, error);
  return res.status(500).json({ message: 'Internal server error' });
}

async function deleteAssets(keys) {
  for (const key of keys.filter(Boolean)) {
    await deleteFile(key).catch((error) => console.error('Failed to delete landing page asset:', error));
  }
}

function serializeItem(item) {
  const plain = item?.toObject ? item.toObject() : item;
  const rest = { ...plain };
  ITEM_ASSETS.forEach(({ field }) => { delete rest[`${field}Key`]; });
  return rest;
}

function serializeSection(section) {
  const plain = section?.toObject ? section.toObject() : section;
  const items = (plain.items || []).map(serializeItem);
  if (plain.type === 'HERO_GRID') {
    const placements = resolveHeroPlacements(items);
    items.forEach((item, index) => { item.placement = placements[index]; });
  }
  return { ...plain, items };
}

async function findSectionOr404(req, res, select) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ message: 'Invalid section ID' });
    return null;
  }
  const query = LandingSection.findById(req.params.id);
  if (select) query.select(select);
  const section = await query;
  if (!section) res.status(404).json({ message: 'Landing page section not found' });
  return section;
}

// ---------------------------------------------------------------------------
// Public
// ---------------------------------------------------------------------------

async function buildPublicSection(section, now = new Date()) {
  let items;
  if (section.type === 'HERO_GRID') {
    // Resolve roles over every banner first so scheduled/hidden banners don't shift the others.
    const placements = resolveHeroPlacements(section.items || []);
    items = (section.items || [])
      .map((item, index) => ({ ...serializeItem(item), placement: placements[index] }))
      .filter((item) => isHeroItemLive(item, now))
      .map(({ clicks: _clicks, ...item }) => item);
  } else {
    items = (section.items || []).filter((item) => item.isActive !== false).map(serializeItem);
  }
  const result = {
    _id: section._id,
    type: section.type,
    title: section.title,
    titleAr: section.titleAr,
    subtitle: section.subtitle,
    subtitleAr: section.subtitleAr,
    viewAllUrl: section.viewAllUrl,
    layout: section.layout,
    dealEndsAt: section.dealEndsAt,
    standaloneHero: section.standaloneHero === true,
    items,
  };

  if (section.type === 'HERO_GRID') {
    result.heroSettings = { layout: 'GRID', autoplay: true, intervalSeconds: 6, ...(section.heroSettings || {}) };
  }

  // Replace the original seeded campaign copy while preserving custom subtitles.
  if (section.type === 'DEAL_COUNTDOWN') {
    if (['Up to 50% off selected fragrances. Hurry — the clock is ticking!', 'Explore products with special prices.'].includes(result.subtitle)) {
      result.subtitle = 'Discover our latest offers and enjoy great savings.';
    }
    if (['خصم يصل إلى 50% على عطور مختارة. أسرع — الوقت يمضي!', 'اكتشف المنتجات بأسعار مخفضة.'].includes(result.subtitleAr)) {
      result.subtitleAr = 'اكتشف أحدث عروضنا واستمتع بتوفير مميز.';
    }
  }

  if (PRODUCT_SECTION_TYPES.has(section.type)) {
    const products = await resolveProductSource(section.productSource);
    result.products = products;
  }

  if (section.type === 'QUAD_CARDS') {
    result.items = await Promise.all(items.map(async (item) => ({
      ...item,
      products: await resolveProductSource(item.category
        ? { mode: 'CATEGORY', category: item.category, limit: 4 }
        : { mode: 'NEWEST', limit: 4 }),
    })));
  }

  if (section.type === 'CATEGORY_SLIDER') {
    result.categories = await Category.find({ status: 'ACTIVE' })
      .select('name slug imageUrl description sortOrder')
      .sort({ sortOrder: 1, name: 1 })
      .limit(Math.min(Number(section.productSource?.limit) || 20, 50))
      .lean();
  }

  return result;
}

async function getPublicLandingPage(_req, res) {
  try {
    const sections = await LandingSection.find({ isActive: true })
      .sort({ sortOrder: 1, createdAt: 1 })
      .populate('items.category', 'name slug')
      .lean();

    // An unconfigured store automatically features discounted products. A hidden
    // sale section explicitly disables the automatic banner.
    if (!sections.some((section) => section.type === 'DEAL_COUNTDOWN') &&
      !(await LandingSection.exists({ type: 'DEAL_COUNTDOWN' }))) {
      sections.push({
        _id: 'automatic-sale', type: 'DEAL_COUNTDOWN', title: 'Sale', titleAr: 'التخفيضات',
        productSource: { mode: 'ON_SALE', limit: 10 }, viewAllUrl: '/store/sale',
      });
    }
    const now = new Date();
    const resolved = await Promise.all(sections.map((section) => buildPublicSection(section, now).catch((error) => {
      console.error(`Failed to resolve landing section ${section._id}:`, error);
      return null;
    })));

    return res.status(200).json({ sections: resolved.filter(Boolean) });
  } catch (error) {
    return handleError(res, error, 'Get public landing page');
  }
}

// ---------------------------------------------------------------------------
// Admin: sections
// ---------------------------------------------------------------------------

async function listSections(_req, res) {
  try {
    const sections = await LandingSection.find()
      .sort({ sortOrder: 1, createdAt: 1 })
      .populate('items.category', 'name slug')
      .populate('productSource.category', 'name slug')
      .populate('productSource.brand', 'name slug')
      .populate('productSource.productCollection', 'name key')
      .populate('productSource.products', 'name slug images')
      .lean();
    return res.status(200).json({ count: sections.length, sectionTypes: SECTION_TYPES, sections: sections.map(serializeSection) });
  } catch (error) {
    return handleError(res, error, 'List landing sections');
  }
}

async function getSection(req, res) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid section ID' });
    }
    const section = await LandingSection.findById(req.params.id)
      .populate('items.category', 'name slug')
      .populate('productSource.category', 'name slug')
      .populate('productSource.brand', 'name slug')
      .populate('productSource.productCollection', 'name key')
      .populate('productSource.products', 'name slug images')
      .lean();
    if (!section) return res.status(404).json({ message: 'Landing page section not found' });
    return res.status(200).json({ section: serializeSection(section) });
  } catch (error) {
    return handleError(res, error, 'Get landing section');
  }
}

async function createSection(req, res) {
  try {
    const { type } = req.body;
    if (!SECTION_TYPES.includes(type)) {
      return res.status(400).json({ message: `type must be one of ${SECTION_TYPES.join(', ')}` });
    }

    const last = await LandingSection.findOne().sort({ sortOrder: -1 }).select('sortOrder').lean();
    const section = new LandingSection({ type, sortOrder: (last?.sortOrder ?? -1) + 1, updatedBy: req.user?._id });
    if (type === 'DEAL_COUNTDOWN' && !req.body.productSource) {
      section.productSource = { mode: 'ON_SALE', limit: 10 };
    }
    applySectionFields(section, req.body);
    await section.save();

    return res.status(201).json({ message: 'Landing page section created successfully', section: serializeSection(section) });
  } catch (error) {
    return handleError(res, error, 'Create landing section');
  }
}

async function updateSection(req, res) {
  try {
    const section = await findSectionOr404(req, res);
    if (!section) return undefined;

    applySectionFields(section, req.body);
    section.updatedBy = req.user?._id || section.updatedBy;
    await section.save();

    return res.status(200).json({ message: 'Landing page section updated successfully', section: serializeSection(section) });
  } catch (error) {
    return handleError(res, error, 'Update landing section');
  }
}

async function deleteSection(req, res) {
  try {
    const section = await findSectionOr404(req, res, ASSET_KEYS_SELECT);
    if (!section) return undefined;

    const keys = section.items.flatMap(itemAssetKeys);
    await section.deleteOne();
    await deleteAssets(keys);

    return res.status(200).json({ message: 'Landing page section deleted successfully' });
  } catch (error) {
    return handleError(res, error, 'Delete landing section');
  }
}

async function reorderSections(req, res) {
  try {
    const ids = Array.isArray(req.body.ids) ? req.body.ids.map(String) : null;
    if (!ids || !ids.length || ids.some((id) => !mongoose.isValidObjectId(id))) {
      return res.status(400).json({ message: 'ids must be a non-empty array of section IDs' });
    }
    if (new Set(ids).size !== ids.length) {
      return res.status(400).json({ message: 'ids must not contain duplicates' });
    }

    const total = await LandingSection.countDocuments({ _id: { $in: ids } });
    if (total !== ids.length) return res.status(404).json({ message: 'One or more sections were not found' });

    await LandingSection.bulkWrite(ids.map((id, index) => ({
      updateOne: { filter: { _id: id }, update: { $set: { sortOrder: index } } },
    })));

    return res.status(200).json({ message: 'Landing page sections reordered successfully' });
  } catch (error) {
    return handleError(res, error, 'Reorder landing sections');
  }
}

// ---------------------------------------------------------------------------
// Admin: section items
// ---------------------------------------------------------------------------

async function createItem(req, res) {
  const uploaded = [];
  try {
    const section = await findSectionOr404(req, res, ASSET_KEYS_SELECT);
    if (!section) return undefined;

    validateItemUploads(req, section);

    const item = section.items.create({});
    applyItemFields(item, req.body, section.type);

    if (section.type === 'HERO_GRID') {
      materializeHeroPlacements(section);
      if (!item.placement) item.placement = defaultPlacementFor(section.items);
      assertHeroLimits([...section.items, item], ValidationError);
    }

    await applyItemAssets(req, item, uploaded);

    section.items.push(item);
    section.updatedBy = req.user?._id || section.updatedBy;
    await section.save();

    return res.status(201).json({ message: 'Section item created successfully', item: serializeItem(item) });
  } catch (error) {
    await deleteAssets(uploaded);
    return handleError(res, error, 'Create landing section item');
  }
}

async function updateItem(req, res) {
  const uploaded = [];
  try {
    const section = await findSectionOr404(req, res, ASSET_KEYS_SELECT);
    if (!section) return undefined;

    const item = mongoose.isValidObjectId(req.params.itemId) ? section.items.id(req.params.itemId) : null;
    if (!item) return res.status(404).json({ message: 'Section item not found' });

    validateItemUploads(req, section);

    const replacedKeys = [];
    if (section.type === 'HERO_GRID') materializeHeroPlacements(section);
    applyItemFields(item, req.body, section.type);
    if (section.type === 'HERO_GRID') assertHeroLimits(section.items, ValidationError);
    await applyItemAssets(req, item, uploaded, replacedKeys);

    section.updatedBy = req.user?._id || section.updatedBy;
    await section.save();
    await deleteAssets(replacedKeys);

    return res.status(200).json({ message: 'Section item updated successfully', item: serializeItem(item) });
  } catch (error) {
    await deleteAssets(uploaded);
    return handleError(res, error, 'Update landing section item');
  }
}

async function deleteItem(req, res) {
  try {
    const section = await findSectionOr404(req, res, ASSET_KEYS_SELECT);
    if (!section) return undefined;

    const item = mongoose.isValidObjectId(req.params.itemId) ? section.items.id(req.params.itemId) : null;
    if (!item) return res.status(404).json({ message: 'Section item not found' });

    const keys = itemAssetKeys(item);
    section.items.pull({ _id: item._id });
    await section.save();
    await deleteAssets(keys);

    return res.status(200).json({ message: 'Section item deleted successfully' });
  } catch (error) {
    return handleError(res, error, 'Delete landing section item');
  }
}

async function reorderItems(req, res) {
  try {
    const section = await findSectionOr404(req, res, ASSET_KEYS_SELECT);
    if (!section) return undefined;

    const ids = Array.isArray(req.body.ids) ? req.body.ids.map(String) : null;
    const currentIds = section.items.map((item) => String(item._id));
    const isPermutation = ids
      && ids.length === currentIds.length
      && new Set(ids).size === ids.length
      && ids.every((id) => currentIds.includes(id));
    if (!isPermutation) {
      return res.status(400).json({ message: 'ids must list every item of the section exactly once' });
    }

    const byId = new Map(section.items.map((item) => [String(item._id), item]));
    section.items = ids.map((id) => byId.get(id));
    await section.save();

    return res.status(200).json({ message: 'Section items reordered successfully', section: serializeSection(section) });
  } catch (error) {
    return handleError(res, error, 'Reorder landing section items');
  }
}

// ---------------------------------------------------------------------------
// Public: hero banner click tracking (sent with navigator.sendBeacon from the storefront)
// ---------------------------------------------------------------------------

async function trackItemClick(req, res) {
  try {
    const { itemId } = req.params;
    if (!mongoose.isValidObjectId(itemId)) return res.status(400).json({ message: 'Invalid item ID' });

    const result = await LandingSection.updateOne(
      { type: 'HERO_GRID', isActive: true, 'items._id': itemId },
      { $inc: { 'items.$.clicks': 1 } },
    );
    if (!result.matchedCount) return res.status(404).json({ message: 'Banner not found' });
    return res.status(204).end();
  } catch (error) {
    return handleError(res, error, 'Track hero click');
  }
}

// ---------------------------------------------------------------------------
// Admin: default layout
// ---------------------------------------------------------------------------

const IMG = {
  discountBg: '/store/images/discount-bg.png',
  elegantOud: '/store/images/product-elegant-oud-hero.png',
  perfumesBottle: '/store/images/promo-perfumes-bottle.png',
  perfumesBg: '/store/images/promo-perfumes-bg.png',
  bakhoorBg: '/store/images/promo-bakhoor-bg.png',
  bakhoorJar: '/store/images/promo-bakhoor-jar.png',
};

async function buildDefaultSections() {
  const categories = await Category.find({ status: 'ACTIVE' }).sort({ sortOrder: 1, name: 1 }).limit(4).lean();
  await ensureDefaultCollections();
  const collections = await ProductCollection.find({ key: { $in: ['new-arrival', 'recommended', 'packages'] } })
    .select('_id key').lean();
  const collectionId = (key) => collections.find((entry) => entry.key === key)?._id || null;
  const quadTitles = [
    { title: 'Top picks in perfumes', titleAr: 'أفضل اختيارات العطور' },
    { title: 'Bakhoor & home fragrance', titleAr: 'البخور والعطور المنزلية' },
    { title: 'Gifts for every occasion', titleAr: 'هدايا لكل مناسبة' },
    { title: 'Best deals for you', titleAr: 'أفضل العروض لك' },
  ];

  return [
    {
      type: 'HERO_GRID',
      name: 'Hero banner grid',
      heroSettings: { layout: 'GRID', autoplay: true, intervalSeconds: 6 },
      items: [
        {
          placement: 'MAIN',
          badge: 'Mega Deals', badgeAr: 'عروض ضخمة',
          title: 'Up to 50% off luxury oud', titleAr: 'خصم يصل إلى 50% على العود الفاخر',
          subtitle: 'Hand-crafted Arabian fragrances, delivered as fast as tomorrow.',
          subtitleAr: 'عطور عربية مصنوعة بإتقان، مع توصيل سريع حتى الغد.',
          buttonLabel: 'Shop Now', buttonLabelAr: 'تسوق الآن',
          linkUrl: '/store/category', imageUrl: IMG.discountBg, secondaryImageUrl: IMG.elegantOud,
        },
        {
          placement: 'SIDE',
          badge: 'Flash Sale', badgeAr: 'تخفيضات سريعة',
          title: 'Mid Night from AED 120', titleAr: 'منتصف الليل ابتداءً من 120 درهم',
          buttonLabel: 'Shop Now', buttonLabelAr: 'تسوق الآن',
          linkUrl: '/store/category', secondaryImageUrl: IMG.perfumesBottle,
        },
        {
          placement: 'SIDE',
          badge: 'New', badgeAr: 'جديد',
          title: 'Bakhoor Collection', titleAr: 'مجموعة البخور',
          subtitle: 'Warm, smoky & timeless', subtitleAr: 'دافئ وفاخر وخالد',
          linkUrl: '/store/category', imageUrl: IMG.bakhoorBg, secondaryImageUrl: IMG.bakhoorJar,
        },
      ],
    },
    {
      type: 'FEATURE_STRIP',
      name: 'Feature strip',
      items: [
        { title: 'Free Delivery & Returns*', titleAr: 'توصيل وإرجاع مجاني*' },
        { title: 'Online Self-Service', titleAr: 'خدمة ذاتية عبر الإنترنت' },
        { title: '100% Genuine Guaranteed', titleAr: 'ضمان أصالة 100%' },
        { title: 'Secure Payment', titleAr: 'دفع آمن' },
        { title: '100% authentic products', titleAr: 'منتجات أصلية 100%' },
      ],
    },
    {
      type: 'CATEGORY_SLIDER',
      name: 'Shop by category',
      title: 'Shop by Category', titleAr: 'تسوق حسب الفئة',
      subtitle: 'Find the perfect scent for every mood and moment',
      subtitleAr: 'اعثر على العطر المثالي لكل مزاج ولحظة',
      productSource: { mode: 'NEWEST', limit: 20 },
    },
    {
      type: 'QUAD_CARDS',
      name: 'Category cards',
      items: quadTitles.map((copy, index) => ({
        ...copy,
        category: categories[index]?._id || null,
        linkUrl: categories[index]?.slug ? `/store/category/${categories[index].slug}` : '/store/category',
      })),
    },
    {
      type: 'DEAL_COUNTDOWN',
      name: 'Flash sale',
      title: 'Flash Sale', titleAr: 'تخفيضات سريعة',
      subtitle: 'Discover our latest offers and enjoy great savings.',
      subtitleAr: 'اكتشف أحدث عروضنا واستمتع بتوفير مميز.',
      viewAllUrl: '/store/sale',
      productSource: { mode: 'ON_SALE', limit: 10 },
    },
    {
      type: 'PRODUCT_CAROUSEL',
      name: 'New arrivals',
      title: 'New Arrival', titleAr: 'وصل حديثاً',
      subtitle: 'Fresh blends that just landed in the boutique',
      subtitleAr: 'تركيبات جديدة وصلت للتو إلى البوتيك',
      viewAllUrl: '/store/collection/new-arrival',
      productSource: { mode: 'COLLECTION', productCollection: collectionId('new-arrival'), limit: 10 },
    },
    {
      type: 'PROMO_DUO',
      name: 'Promo banners',
      items: [
        {
          title: 'Arabic Perfumes', titleAr: 'عطور عربية',
          subtitle: 'Pure, alcohol-free compositions rooted in Indian tradition and depth',
          subtitleAr: 'تركيبات نقية خالية من الكحول مستوحاة من العمق والتراث الهندي',
          buttonLabel: 'Shop Now', buttonLabelAr: 'تسوق الآن',
          linkUrl: '/store/category', imageUrl: IMG.perfumesBg, secondaryImageUrl: IMG.perfumesBottle,
        },
        {
          title: 'Arabic Bakhoor', titleAr: 'بخور عربي',
          subtitle: 'Rich Arabian incense with warmth, depth, and timeless elegance.',
          subtitleAr: 'بخور عربي غني بالدفء والعمق والأناقة الخالدة.',
          buttonLabel: 'Shop Now', buttonLabelAr: 'تسوق الآن',
          linkUrl: '/store/category', imageUrl: IMG.bakhoorBg, secondaryImageUrl: IMG.bakhoorJar,
        },
      ],
    },
    {
      type: 'PRODUCT_CAROUSEL',
      name: 'Recommended',
      title: 'Recommended for you', titleAr: 'موصى به لك',
      subtitle: "Hand-picked scents we think you'll love",
      subtitleAr: 'عطور مختارة بعناية نعتقد أنها ستعجبك',
      viewAllUrl: '/store/collection/recommended',
      productSource: { mode: 'COLLECTION', productCollection: collectionId('recommended'), limit: 10 },
    },
    {
      type: 'PRODUCT_CAROUSEL',
      name: 'Packages',
      title: 'Packages', titleAr: 'الباقات',
      subtitle: 'Curated gift sets at special prices',
      subtitleAr: 'مجموعات هدايا مختارة بأسعار خاصة',
      viewAllUrl: '/store/collection/packages',
      productSource: { mode: 'COLLECTION', productCollection: collectionId('packages'), limit: 10 },
    },
    {
      type: 'PAYMENT_METHODS',
      name: 'Payment methods',
      title: 'Secure & Flexible Payments', titleAr: 'مدفوعات آمنة ومرنة',
      subtitle: 'Pay instantly, split your purchase, or pay when it arrives — every transaction is encrypted end-to-end.',
      subtitleAr: 'ادفع فوراً، أو قسّم مشترياتك، أو ادفع عند الاستلام — كل معاملة مشفّرة بالكامل.',
    },
    {
      type: 'TESTIMONIALS',
      name: 'Testimonials',
      title: 'Loved by Fragrance Lovers', titleAr: 'محبوب من عشاق العطور',
      subtitle: 'Rated 4.9 / 5 from 2,000+ verified reviews',
      subtitleAr: 'تقييم 4.9 / 5 من أكثر من 2000 مراجعة موثقة',
      items: [
        {
          title: 'Mahmoud G.', titleAr: 'محمود غ.', subtitle: 'Dubai', subtitleAr: 'دبي', badge: 'Elegant Oud', rating: 5,
          description: 'Absolutely stunning. The oud is rich and smooth, and it lasts all day — I get compliments every time I wear it.',
          descriptionAr: 'رائع جداً. العود غني وناعم ويدوم طوال اليوم — أتلقى المديح في كل مرة أضعه فيها.',
        },
        {
          title: 'Sara A.', titleAr: 'سارة أ.', subtitle: 'Abu Dhabi', subtitleAr: 'أبوظبي', badge: 'Mid Night', rating: 5,
          description: 'Mid Night is my new signature scent. Elegant packaging, fast delivery and the fragrance is pure luxury.',
          descriptionAr: 'منتصف الليل أصبح عطري المفضل. تغليف أنيق وتوصيل سريع والرائحة فخامة خالصة.',
        },
        {
          title: 'Omar K.', titleAr: 'عمر ك.', subtitle: 'Sharjah', subtitleAr: 'الشارقة', badge: 'Royal Oud Bakhoor', rating: 4.5,
          description: 'The bakhoor fills the whole majlis with a warm, beautiful aroma. Authentic quality, just like the old souq.',
          descriptionAr: 'البخور يملأ المجلس برائحة دافئة وجميلة. جودة أصلية تماماً مثل السوق القديم.',
        },
      ],
    },
    {
      type: 'NEWSLETTER',
      name: 'Newsletter',
      title: 'Join the Oudwood Circle', titleAr: 'انضم إلى دائرة أودوود',
      subtitle: 'Early access to new launches, private offers and 10% off your first order.',
      subtitleAr: 'وصول مبكر للإصدارات الجديدة وعروض خاصة وخصم 10% على طلبك الأول.',
    },
  ].map((section, index) => ({ ...section, sortOrder: index, isActive: true }));
}

async function seedDefaultSections(req, res) {
  try {
    const existing = await LandingSection.countDocuments();
    if (existing > 0) {
      return res.status(409).json({ message: 'Landing page already has sections; delete them before loading the default layout' });
    }

    const defaults = await buildDefaultSections();
    const sections = await LandingSection.insertMany(
      defaults.map((section) => ({ ...section, updatedBy: req.user?._id || null })),
    );

    return res.status(201).json({
      message: 'Default landing page layout created successfully',
      count: sections.length,
      sections: sections.map(serializeSection),
    });
  } catch (error) {
    return handleError(res, error, 'Seed landing sections');
  }
}

module.exports = {
  getPublicLandingPage,
  listSections,
  getSection,
  createSection,
  updateSection,
  deleteSection,
  reorderSections,
  createItem,
  updateItem,
  deleteItem,
  reorderItems,
  seedDefaultSections,
  trackItemClick,
};
