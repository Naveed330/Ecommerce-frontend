const mongoose = require('mongoose');

const stockAdjustmentItemSchema = new mongoose.Schema(
  {
    variant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: true,
    },

    systemQuantity: {
      type: Number,
      required: true,
      min: 0,
    },

    adjustmentQuantity: {
      type: Number,
      required: true,
    },

    finalQuantity: {
      type: Number,
      required: true,
      min: 0,
    },

    reason: {
      type: String,
      default: '',
      trim: true,
    },

    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    _id: false,
  }
);

const stockAdjustmentSchema = new mongoose.Schema(
  {
    adjustmentNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },

    warehouse: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true,
      index: true,
    },

    items: {
      type: [stockAdjustmentItemSchema],
      default: [],
      validate: {
        validator(value) {
          return Array.isArray(value) && value.length > 0;
        },
        message: 'Adjustment items are required',
      },
    },

    status: {
      type: String,
      enum: ['DRAFT', 'PENDING', 'APPROVED', 'POSTED', 'CANCELLED'],
      default: 'DRAFT',
      index: true,
    },

    reason: {
      type: String,
      default: '',
      trim: true,
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    postedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },

    approvedAt: {
      type: Date,
      default: null,
    },

    postedAt: {
      type: Date,
      default: null,
    },

    notes: {
      type: String,
      default: '',
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('StockAdjustment', stockAdjustmentSchema);
