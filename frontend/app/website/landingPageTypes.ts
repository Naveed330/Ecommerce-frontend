// Shared types + metadata for the dynamic landing page.
// Used by the storefront renderer (StoreHome) and the admin CMS editor so both agree on
// which section types exist and which fields each one uses.

export type LandingSectionType =
  | "HERO_GRID"
  | "FEATURE_STRIP"
  | "CATEGORY_SLIDER"
  | "QUAD_CARDS"
  | "DEAL_COUNTDOWN"
  | "PRODUCT_CAROUSEL"
  | "PROMO_DUO"
  | "PAYMENT_METHODS"
  | "TESTIMONIALS"
  | "NEWSLETTER";

export type ProductSourceMode = "NEWEST" | "FEATURED" | "ON_SALE" | "CATEGORY" | "BRAND" | "COLLECTION" | "MANUAL";

export interface NamedRef {
  _id: string;
  name: string;
  slug?: string;
  images?: { url: string; alt?: string; sortOrder?: number }[];
}

export interface StoreProductSummary {
  discountPercentage?: number | null;
  saleStartsAt?: string | null;
  saleEndsAt?: string | null;
  freeDelivery?: boolean;
  deliveryType?: "NORMAL" | "EXPRESS";
  _id: string;
  name: string;
  slug: string;
  images?: { url: string; alt?: string; sortOrder?: number }[];
  price: number;
  compareAtPrice?: number | null;
  defaultVariantId?: string | null;
  variantCount?: number;
  variants?: {
    _id: string;
    stockSummary?: { totalAvailable: number; status: string };
    name?: string;
    images?: { url: string; alt?: string; sortOrder?: number }[];
    freeDelivery?: boolean;
    sellingPrice: number;
    discountPercentage?: number | null;
    saleStartsAt?: string | null;
    saleEndsAt?: string | null;
    compareAtPrice?: number | null;
  }[];
  isFeatured?: boolean;
  rating?: number;
  reviewCount?: number;
  shortDescription?: string;
  brand?: { _id: string; name: string; slug?: string } | null;
  stockSummary?: { totalAvailable: number; status: string };
  createdAt?: string;
}

export interface LandingCategory {
  _id: string;
  name: string;
  slug: string;
  imageUrl?: string | null;
  description?: string;
}

export type HeroPlacement = "MAIN" | "SIDE";
export type HeroTextTheme = "AUTO" | "PANEL" | "DARK" | "LIGHT";
export type HeroTextAlign = "START" | "CENTER" | "END";

export interface HeroSettings {
  layout: "GRID" | "FULL_WIDTH";
  autoplay: boolean;
  intervalSeconds: number;
}

export const DEFAULT_HERO_SETTINGS: HeroSettings = { layout: "GRID", autoplay: true, intervalSeconds: 6 };
export const HERO_LIMITS: Record<HeroPlacement, number> = { MAIN: 8, SIDE: 2 };

export interface LandingItem {
  _id: string;
  title?: string;
  titleAr?: string;
  subtitle?: string;
  subtitleAr?: string;
  description?: string;
  descriptionAr?: string;
  badge?: string;
  badgeAr?: string;
  tagline?: string;
  taglineAr?: string;
  buttonLabel?: string;
  buttonLabelAr?: string;
  altText?: string;
  altTextAr?: string;
  linkUrl?: string;
  imageUrl?: string | null;
  mobileImageUrl?: string | null;
  secondaryImageUrl?: string | null;
  logoUrl?: string | null;
  backgroundVideoUrl?: string | null;
  rating?: number | null;
  category?: NamedRef | string | null;
  isActive?: boolean;
  products?: StoreProductSummary[];
  // Hero banners only
  placement?: HeroPlacement | null;
  textTheme?: HeroTextTheme;
  textAlign?: HeroTextAlign;
  overlayOpacity?: number;
  startsAt?: string | null;
  endsAt?: string | null;
  clicks?: number;
}

/** Mirrors the backend schedule check (services/heroBannerService.js). */
export const isHeroItemLive = (item: LandingItem, at: Date = new Date()) => {
  if (item.isActive === false) return false;
  const time = at.getTime();
  if (item.startsAt && new Date(item.startsAt).getTime() > time) return false;
  if (item.endsAt && new Date(item.endsAt).getTime() <= time) return false;
  return true;
};

export interface ProductSource {
  mode: ProductSourceMode;
  category?: NamedRef | string | null;
  brand?: NamedRef | string | null;
  productCollection?: (NamedRef & { key?: string }) | string | null;
  products?: (NamedRef | string)[];
  limit?: number;
}

export interface LandingSection {
  _id: string;
  type: LandingSectionType;
  name?: string;
  title?: string;
  titleAr?: string;
  subtitle?: string;
  subtitleAr?: string;
  viewAllUrl?: string;
  layout?: "carousel" | "grid";
  dealEndsAt?: string | null;
  productSource?: ProductSource;
  items: LandingItem[];
  isActive?: boolean;
  standaloneHero?: boolean;
  heroSettings?: HeroSettings;
  sortOrder?: number;
  products?: StoreProductSummary[];
  categories?: LandingCategory[];
  updatedAt?: string;
}

export type ItemFieldKey =
  | "title"
  | "subtitle"
  | "description"
  | "badge"
  | "tagline"
  | "buttonLabel"
  | "linkUrl"
  | "image"
  | "secondaryImage"
  | "logo"
  | "backgroundVideo"
  | "rating"
  | "category";

export interface SectionTypeMeta {
  label: string;
  description: string;
  hasTitle: boolean;
  hasSubtitle: boolean;
  hasViewAll?: boolean;
  hasLayout?: boolean;
  hasDealEndsAt?: boolean;
  hasProductSource?: boolean;
  hasCategoryLimit?: boolean;
  items?: {
    label: string;
    hint: string;
    fields: ItemFieldKey[];
    max?: number;
    labels?: Partial<Record<ItemFieldKey, string>>;
  };
}

export const SECTION_TYPE_META: Record<LandingSectionType, SectionTypeMeta> = {
  HERO_GRID: {
    label: "Hero Banner",
    description: "Rotating main slides with optional side cards, scheduling and a mobile image per banner.",
    hasTitle: false,
    hasSubtitle: false,
    items: {
      label: "Banners",
      hint: "The first visible banner is the big card; the next two are the flash-sale and promo cards. Hidden banners do not occupy a position. Edit each card's copy, logo and images. A background video plays over its fallback image.",
      fields: ["tagline", "badge", "title", "subtitle", "buttonLabel", "linkUrl", "logo", "image", "secondaryImage", "backgroundVideo"],
      max: 3,
      labels: { image: "Background image / video poster", secondaryImage: "Product image (cut-out)", badge: "Badge / flash-sale label" },
    },
  },
  FEATURE_STRIP: {
    label: "Feature Strip",
    description: "Thin strip of trust badges (free delivery, secure payment…).",
    hasTitle: false,
    hasSubtitle: false,
    items: { label: "Features", hint: "Short phrases shown in the strip.", fields: ["title"], max: 10 },
  },
  CATEGORY_SLIDER: {
    label: "Category Slider",
    description: "Carousel of active catalog categories (pulled automatically).",
    hasTitle: true,
    hasSubtitle: true,
    hasCategoryLimit: true,
  },
  QUAD_CARDS: {
    label: "Category Cards (2×2)",
    description: "Cards showing 4 products each from a chosen category.",
    hasTitle: false,
    hasSubtitle: false,
    items: {
      label: "Cards",
      hint: "Each card shows 4 products from its category (newest products if none chosen).",
      fields: ["title", "category", "linkUrl"],
      max: 8,
    },
  },
  DEAL_COUNTDOWN: {
    label: "Deal Countdown",
    description: "Flash-sale bar with a countdown timer and product carousel.",
    hasTitle: true,
    hasSubtitle: true,
    hasViewAll: true,
    hasDealEndsAt: true,
    hasProductSource: true,
  },
  PRODUCT_CAROUSEL: {
    label: "Product Carousel",
    description: "Row of products from your catalog (newest, featured, on sale, category…).",
    hasTitle: true,
    hasSubtitle: true,
    hasViewAll: true,
    hasLayout: true,
    hasProductSource: true,
  },
  PROMO_DUO: {
    label: "Promo Banners",
    description: "Side-by-side promotional banners.",
    hasTitle: false,
    hasSubtitle: false,
    items: {
      label: "Banners",
      hint: "Usually two banners.",
      fields: ["title", "subtitle", "buttonLabel", "linkUrl", "image", "secondaryImage"],
      max: 4,
      labels: { image: "Background image", secondaryImage: "Product image (cut-out)" },
    },
  },
  PAYMENT_METHODS: {
    label: "Payment Methods",
    description: "Showcase of accepted payment methods.",
    hasTitle: true,
    hasSubtitle: true,
  },
  TESTIMONIALS: {
    label: "Testimonials",
    description: "Customer reviews carousel.",
    hasTitle: true,
    hasSubtitle: true,
    items: {
      label: "Reviews",
      hint: "Customer name, city, product and review text.",
      fields: ["title", "subtitle", "badge", "rating", "description"],
      labels: { title: "Customer name", subtitle: "City", badge: "Product", description: "Review" },
    },
  },
  NEWSLETTER: {
    label: "Newsletter",
    description: "Email signup box; subscribers are saved to the database.",
    hasTitle: true,
    hasSubtitle: true,
  },
};

export const SECTION_TYPES = Object.keys(SECTION_TYPE_META) as LandingSectionType[];

export const PRODUCT_SOURCE_LABELS: Record<ProductSourceMode, string> = {
  NEWEST: "Newest products",
  FEATURED: "Featured products",
  ON_SALE: "Products on sale",
  CATEGORY: "Products from a category",
  BRAND: "Products from a brand",
  COLLECTION: "Products from a collection (New Arrival, Recommended…)",
  MANUAL: "Hand-picked products",
};

export const ITEM_FIELD_LABELS: Record<ItemFieldKey, string> = {
  title: "Title",
  subtitle: "Subtitle",
  description: "Description",
  badge: "Badge",
  tagline: "Tagline",
  buttonLabel: "Button label",
  linkUrl: "Link URL",
  image: "Image",
  secondaryImage: "Secondary image",
  logo: "Logo",
  backgroundVideo: "Background video",
  rating: "Rating (0-5)",
  category: "Category",
};

export const getApiBase = () => {
  const configured = (process.env.NEXT_PUBLIC_API_URL || "").trim().replace(/\/+$/, "");
  if (configured) return configured;
  if (typeof window !== "undefined" && /^(localhost|127\.0\.0\.1)$/.test(window.location.hostname)) {
    return `${window.location.protocol}//${window.location.hostname}:5000/api`;
  }
  return "";
};

export const refId = (value: NamedRef | string | null | undefined) =>
  typeof value === "string" ? value : value?._id ?? "";
