const mongoose = require("mongoose");

const SECTION_TYPES = [
  "HERO_GRID",
  "FEATURE_STRIP",
  "CATEGORY_SLIDER",
  "QUAD_CARDS",
  "DEAL_COUNTDOWN",
  "PRODUCT_CAROUSEL",
  "PROMO_DUO",
  "PAYMENT_METHODS",
  "TESTIMONIALS",
  "NEWSLETTER",
];

const PRODUCT_SOURCE_MODES = [
  "NEWEST",
  "FEATURED",
  "ON_SALE",
  "CATEGORY",
  "BRAND",
  "COLLECTION",
  "MANUAL",
];

// Hero banners: MAIN items rotate in the large slot, SIDE items are the smaller tiles beside it.
const HERO_PLACEMENTS = ["MAIN", "SIDE"];
const HERO_LIMITS = { MAIN: 8, SIDE: 2 };
// AUTO keeps the original look: white panel over full-bleed images, plain text otherwise.
const HERO_TEXT_THEMES = ["AUTO", "PANEL", "DARK", "LIGHT"];
const HERO_TEXT_ALIGNS = ["START", "CENTER", "END"];
const HERO_LAYOUTS = ["GRID", "FULL_WIDTH"];

const landingItemSchema = new mongoose.Schema(
  {
    title: { type: String, default: "", trim: true },
    titleAr: { type: String, default: "", trim: true },
    subtitle: { type: String, default: "", trim: true },
    subtitleAr: { type: String, default: "", trim: true },
    description: { type: String, default: "", trim: true },
    descriptionAr: { type: String, default: "", trim: true },
    badge: { type: String, default: "", trim: true },
    badgeAr: { type: String, default: "", trim: true },
    tagline: { type: String, default: "", trim: true },
    taglineAr: { type: String, default: "", trim: true },
    buttonLabel: { type: String, default: "", trim: true },
    buttonLabelAr: { type: String, default: "", trim: true },
    altText: { type: String, default: "", trim: true },
    altTextAr: { type: String, default: "", trim: true },
    linkUrl: { type: String, default: "", trim: true },
    imageUrl: { type: String, default: null, trim: true },
    imageKey: { type: String, default: null, trim: true, select: false },
    // Optional portrait crop shown on phones instead of imageUrl.
    mobileImageUrl: { type: String, default: null, trim: true },
    mobileImageKey: { type: String, default: null, trim: true, select: false },
    secondaryImageUrl: { type: String, default: null, trim: true },
    secondaryImageKey: {
      type: String,
      default: null,
      trim: true,
      select: false,
    },
    logoUrl: { type: String, default: null, trim: true },
    logoKey: { type: String, default: null, trim: true, select: false },
    backgroundVideoUrl: { type: String, default: null, trim: true },
    backgroundVideoKey: {
      type: String,
      default: null,
      trim: true,
      select: false,
    },
    rating: { type: Number, default: null, min: 0, max: 5 },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },
    isActive: { type: Boolean, default: true },
    // Hero-only presentation. null placement = legacy positional role (see services/heroBannerService.js).
    placement: { type: String, enum: HERO_PLACEMENTS, default: null },
    textTheme: { type: String, enum: HERO_TEXT_THEMES, default: "AUTO" },
    textAlign: { type: String, enum: HERO_TEXT_ALIGNS, default: "START" },
    overlayOpacity: { type: Number, default: 35, min: 0, max: 80 },
    startsAt: { type: Date, default: null },
    endsAt: { type: Date, default: null },
    clicks: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

const heroSettingsSchema = new mongoose.Schema(
  {
    layout: { type: String, enum: HERO_LAYOUTS, default: "GRID" },
    autoplay: { type: Boolean, default: true },
    intervalSeconds: { type: Number, default: 6, min: 3, max: 20 },
  },
  { _id: false },
);

const productSourceSchema = new mongoose.Schema(
  {
    mode: { type: String, enum: PRODUCT_SOURCE_MODES, default: "NEWEST" },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },
    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Brand",
      default: null,
    },
    productCollection: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "ProductCollection",
      default: null,
    },
    products: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }],
    limit: { type: Number, default: 10, min: 1, max: 50 },
  },
  { _id: false },
);

const landingSectionSchema = new mongoose.Schema(
  {
    type: { type: String, enum: SECTION_TYPES, required: true, index: true },
    // Internal label shown only in the admin list.
    name: { type: String, default: "", trim: true },
    title: { type: String, default: "", trim: true },
    titleAr: { type: String, default: "", trim: true },
    subtitle: { type: String, default: "", trim: true },
    subtitleAr: { type: String, default: "", trim: true },
    viewAllUrl: { type: String, default: "", trim: true },
    layout: { type: String, enum: ["carousel", "grid"], default: "carousel" },
    dealEndsAt: { type: Date, default: null },
    productSource: { type: productSourceSchema, default: () => ({}) },
    items: { type: [landingItemSchema], default: [] },
    isActive: { type: Boolean, default: true, index: true },
    standaloneHero: { type: Boolean, default: false },
    heroSettings: { type: heroSettingsSchema, default: () => ({}) },
    sortOrder: { type: Number, default: 0, index: true },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true },
);

landingSectionSchema.index({ isActive: 1, sortOrder: 1 });

const LandingSection = mongoose.model("LandingSection", landingSectionSchema);

module.exports = LandingSection;
module.exports.SECTION_TYPES = SECTION_TYPES;
module.exports.PRODUCT_SOURCE_MODES = PRODUCT_SOURCE_MODES;
module.exports.HERO_PLACEMENTS = HERO_PLACEMENTS;
module.exports.HERO_LIMITS = HERO_LIMITS;
module.exports.HERO_TEXT_THEMES = HERO_TEXT_THEMES;
module.exports.HERO_TEXT_ALIGNS = HERO_TEXT_ALIGNS;
module.exports.HERO_LAYOUTS = HERO_LAYOUTS;
