const mongoose = require('mongoose');

const themeSchema = new mongoose.Schema(
  {
    mode: {
      type: String,
      enum: ['light', 'dark', 'auto'],
      default: 'light',
    },
    primaryColor: {
      type: String,
      default: '#1f2937',
      trim: true,
    },
    secondaryColor: {
      type: String,
      default: '#f59e0b',
      trim: true,
    },
    accentColor: {
      type: String,
      default: '#22c55e',
      trim: true,
    },
    backgroundColor: {
      type: String,
      default: '#ffffff',
      trim: true,
    },
    surfaceColor: {
      type: String,
      default: '#f8fafc',
      trim: true,
    },
    textColor: {
      type: String,
      default: '#0f172a',
      trim: true,
    },
    mutedTextColor: {
      type: String,
      default: '#475569',
      trim: true,
    },
  },
  { _id: false },
);

const headerSchema = new mongoose.Schema(
  {
    enabled: {
      type: Boolean,
      default: true,
    },
    showSearch: {
      type: Boolean,
      default: true,
    },
    showCart: {
      type: Boolean,
      default: true,
    },
    announcementBar: {
      type: String,
      default: '',
      trim: true,
    },
    menuItems: [
      {
        label: {
          type: String,
          required: true,
          trim: true,
        },
        url: {
          type: String,
          default: '#',
          trim: true,
        },
        openInNewTab: {
          type: Boolean,
          default: false,
        },
      },
    ],
  },
  { _id: false },
);

const footerSchema = new mongoose.Schema(
  {
    showNewsletter: {
      type: Boolean,
      default: true,
    },
    columns: [
      {
        title: {
          type: String,
          default: '',
          trim: true,
        },
        links: [
          {
            label: { type: String, trim: true },
            url: { type: String, trim: true, default: '#' },
          },
        ],
      },
    ],
  },
  { _id: false },
);

const contactSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      default: '',
      trim: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    address: {
      type: String,
      default: '',
      trim: true,
    },
    city: {
      type: String,
      default: '',
      trim: true,
    },
    country: {
      type: String,
      default: '',
      trim: true,
    },
    timezone: {
      type: String,
      default: 'UTC',
      trim: true,
    },
  },
  { _id: false },
);

const socialLinksSchema = new mongoose.Schema(
  {
    facebook: { type: String, default: '', trim: true },
    instagram: { type: String, default: '', trim: true },
    x: { type: String, default: '', trim: true },
    linkedin: { type: String, default: '', trim: true },
    youtube: { type: String, default: '', trim: true },
    tiktok: { type: String, default: '', trim: true },
  },
  { _id: false },
);

const seoSchema = new mongoose.Schema(
  {
    metaTitle: {
      type: String,
      default: '',
      trim: true,
    },
    metaDescription: {
      type: String,
      default: '',
      trim: true,
    },
    keywords: {
      type: [String],
      default: [],
    },
  },
  { _id: false },
);

const homepageTaglineItemSchema = new mongoose.Schema(
  {
    icon: {
      type: String,
      default: '',
      trim: true,
    },
    iconKey: {
      type: String,
      default: null,
      trim: true,
      select: false,
    },
    text: {
      type: String,
      default: '',
      trim: true,
    },
  },
);

const homepageHeroSectionSchema = new mongoose.Schema(
  {
    imageUrl: {
      type: String,
      default: null,
      trim: true,
    },
    imageKey: {
      type: String,
      default: null,
      trim: true,
      select: false,
    },
    heading: {
      type: String,
      default: '',
      trim: true,
    },
    subheading: {
      type: String,
      default: '',
      trim: true,
    },
  },
);

const homepageTopBannerSchema = new mongoose.Schema(
  {
    imageUrl: {
      type: String,
      default: null,
      trim: true,
    },
    imageKey: {
      type: String,
      default: null,
      trim: true,
      select: false,
    },
    alt: {
      type: String,
      default: '',
      trim: true,
    },
  },
);

const homepageDiscountBannerSchema = new mongoose.Schema(
  {
    imageUrl: {
      type: String,
      default: null,
      trim: true,
    },
    imageKey: {
      type: String,
      default: null,
      trim: true,
      select: false,
    },
    heading: {
      type: String,
      default: '',
      trim: true,
    },
    subheading: {
      type: String,
      default: '',
      trim: true,
    },
  },
  { _id: false },
);

const homepageHeroVideoSchema = new mongoose.Schema(
  {
    videoUrl: {
      type: String,
      default: null,
      trim: true,
    },
    videoKey: {
      type: String,
      default: null,
      trim: true,
      select: false,
    },
    contentType: {
      type: String,
      default: null,
      trim: true,
    },
  },
  { _id: false },
);

const homepageSchema = new mongoose.Schema(
  {
    topNavBarText: {
      type: String,
      default: '',
      trim: true,
    },
    heroSection: {
      type: [homepageHeroSectionSchema],
      default: () => ([]),
    },
    heroVideo: {
      type: homepageHeroVideoSchema,
      default: null,
    },
    taglineItems: {
      type: [homepageTaglineItemSchema],
      default: [],
    },
    topBanners: {
      type: [homepageTopBannerSchema],
      default: [],
    },
    discountBanner: {
      type: homepageDiscountBannerSchema,
      default: () => ({}),
    },
  },
  { _id: false },
);

const websiteSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      immutable: true,
      trim: true,
    },

    companyName: {
      type: String,
      default: 'My Store',
      trim: true,
    },

    tagline: {
      type: String,
      default: 'Modern commerce for every day',
      trim: true,
    },

    legalName: {
      type: String,
      default: '',
      trim: true,
    },

    description: {
      type: String,
      default: '',
      trim: true,
    },

    logoUrl: {
      type: String,
      default: null,
      trim: true,
    },

    logoKey: {
      type: String,
      default: null,
      select: false,
      trim: true,
    },

    faviconUrl: {
      type: String,
      default: null,
      trim: true,
    },

    faviconKey: {
      type: String,
      default: null,
      select: false,
      trim: true,
    },

    theme: {
      type: themeSchema,
      default: () => ({}),
    },

    header: {
      type: headerSchema,
      default: () => ({}),
    },

    footer: {
      type: footerSchema,
      default: () => ({}),
    },

    contact: {
      type: contactSchema,
      default: () => ({}),
    },

    socialLinks: {
      type: socialLinksSchema,
      default: () => ({}),
    },

    seo: {
      type: seoSchema,
      default: () => ({}),
    },

    homepage: {
      type: homepageSchema,
      default: () => ({}),
    },

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
    },

    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

websiteSettingsSchema.index({ key: 1 }, { unique: true });

module.exports = mongoose.model('WebsiteSettings', websiteSettingsSchema);
