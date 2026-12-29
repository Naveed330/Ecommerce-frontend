const mongoose = require('mongoose');

const productImageSchema = new mongoose.Schema(
  {
    url: {
      type: String,
      required: true,
      trim: true,
    },
    alt: {
      type: String,
      default: '',
      trim: true,
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    _id: false,
  }
);

const productAttributeValueSchema = new mongoose.Schema(
  {
    attribute: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductAttribute',
      required: true,
    },
    value: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    displayValue: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    _id: false,
  }
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 250,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    description: {
      type: String,
      default: '',
    },

    shortDescription: {
      type: String,
      default: '',
      trim: true,
    },

    brand: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
      default: null,
      index: true,
    },

    categories: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Category',
      },
    ],

    // Merchandising collections (New Arrival, Recommended, Packages…). See models/ProductCollection.js.
    collections: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ProductCollection' }],
      default: [],
      index: true,
    },

    images: {
      type: [productImageSchema],
      default: [],
    },

    attributes: {
      type: [productAttributeValueSchema],
      default: [],
    },

    hasVariants: {
      type: Boolean,
      default: false,
    },

    status: {
      type: String,
      enum: ['DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED', 'DELETED'],
      default: 'DRAFT',
      index: true,
    },

    deletedAt: {
      type: Date,
      default: null,
      index: true,
    },

    isFeatured: {
      type: Boolean,
      default: false,
      index: true,
    },

    // Denormalised from published ProductReview documents (see services/productReviewService.js).
    ratingAverage: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },

    ratingCount: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Product payment eligibility; new checkouts support Stripe and COD (legacy provider values are retained).
    paymentMethods: {
      type: [{ type: String, enum: ['STRIPE', 'TABBY', 'TAMARA', 'PAYPAL', 'COD'] }],
      default: [],
    },

    freeDelivery: { type: Boolean, default: false },
    deliveryType: {
      type: String,
      enum: ['NORMAL', 'EXPRESS'],
      default: 'NORMAL',
    },

    seo: {
      title: {
        type: String,
        default: '',
        trim: true,
      },
      description: {
        type: String,
        default: '',
        trim: true,
      },
      keywords: {
        type: [String],
        default: [],
      },
    },

    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

productSchema.index({
  name: 'text',
  description: 'text',
});

productSchema.index({
  brand: 1,
  status: 1,
});

productSchema.index({
  categories: 1,
  status: 1,
});

productSchema.index({
  'attributes.attribute': 1,
});

module.exports = mongoose.model('Product', productSchema);