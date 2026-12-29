const mongoose = require('mongoose');

const productAttributeSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
      index: true,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 120,
      index: true,
    },

    description: {
      type: String,
      default: '',
      trim: true,
    },

    type: {
      type: String,
      enum: ['text', 'number', 'boolean', 'select', 'multiselect', 'color', 'date'],
      default: 'text',
      index: true,
    },

    unit: {
      type: String,
      default: '',
      trim: true,
    },

    options: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'ProductAttributeOption',
        },
      ],
      default: [],
    },

    isVariantAttribute: {
      type: Boolean,
      default: false,
      index: true,
    },

    isFilterable: {
      type: Boolean,
      default: true,
      index: true,
    },

    isRequired: {
      type: Boolean,
      default: false,
    },

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'DELETED'],
      default: 'ACTIVE',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

productAttributeSchema.index({
  name: 'text',
  description: 'text',
});

module.exports = mongoose.model('ProductAttribute', productAttributeSchema);
