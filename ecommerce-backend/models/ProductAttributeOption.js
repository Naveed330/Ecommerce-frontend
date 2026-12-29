const mongoose = require('mongoose');

const productAttributeOptionSchema = new mongoose.Schema(
  {
    attribute: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductAttribute',
      required: true,
      index: true,
    },

    label: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },

    value: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 120,
    },

    sortOrder: {
      type: Number,
      default: 0,
      index: true,
    },

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'DELETED'],
      default: 'ACTIVE',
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

productAttributeOptionSchema.index({ attribute: 1, value: 1 }, { unique: true });
productAttributeOptionSchema.index({ attribute: 1, status: 1, sortOrder: 1, label: 1 });

module.exports = mongoose.model('ProductAttributeOption', productAttributeOptionSchema);
