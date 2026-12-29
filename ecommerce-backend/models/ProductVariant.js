const mongoose = require('mongoose');

const variantImageSchema = new mongoose.Schema(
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

const productVariantAttributeSchema = new mongoose.Schema(
  {
    attribute: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductAttribute',
      required: true,
    },
    option: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductAttributeOption',
      default: null,
      index: true,
    },
    value: {
      type: mongoose.Schema.Types.Mixed,
      default: undefined,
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

const productVariantSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },

    sku: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
      minlength: 1,
    },

    barcode: {
      type: String,
      required: true,
      trim: true,
      unique: true,
      sparse: false,
      index: true,
      minlength: 1,
    },

    name: {
      type: String,
      default: '',
      trim: true,
      maxlength: 250,
    },

    attributes: {
      type: [productVariantAttributeSchema],
      default: [],
    },

    combinationKey: {
      type: String,
      default: null,
      trim: true,
      index: true,
    },

    costPrice: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },

    sellingPrice: {
      type: Number,
      required: true,
      min: 0,
    },

    discountPercentage: { type: Number, min: 0, max: 100, default: null },
    saleStartsAt: { type: Date, default: null },
    saleEndsAt: { type: Date, default: null },

    compareAtPrice: {
      type: Number,
      default: null,
      min: 0,
    },

    weight: {
      type: Number,
      default: 0,
      min: 0,
    },

    weightUnit: {
      type: String,
      enum: ['g', 'kg', 'lb'],
      default: 'kg',
    },

    images: {
      type: [variantImageSchema],
      default: [],
    },

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'DELETED'],
      default: 'ACTIVE',
      index: true,
    },

    deletedAt: {
      type: Date,
      default: null,
      index: true,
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

productVariantSchema.index({
  product: 1,
  status: 1,
});

productVariantSchema.index({
  'attributes.attribute': 1,
});

productVariantSchema.index({
  product: 1,
  combinationKey: 1,
}, {
  unique: true,
  partialFilterExpression: {
    combinationKey: { $type: 'string' },
    status: { $in: ['ACTIVE', 'INACTIVE'] },
  },
});

module.exports = mongoose.model('ProductVariant', productVariantSchema);
