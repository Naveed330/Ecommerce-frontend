const mongoose = require('mongoose');

const stockCountItemSchema = new mongoose.Schema(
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

    countedQuantity: {
      type: Number,
      required: true,
      min: 0,
    },

    differenceQuantity: {
      type: Number,
      required: true,
      default: 0,
    },

    countedAt: {
      type: Date,
      default: null,
    },

    countedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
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

const stockCountSchema = new mongoose.Schema(
  {
    countNumber: {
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
      type: [stockCountItemSchema],
      default: [],
      validate: {
        validator(value) {
          return Array.isArray(value) && value.length > 0;
        },
        message: 'Count items are required',
      },
    },

    type: {
      type: String,
      enum: ['FULL', 'PARTIAL', 'CYCLE'],
      default: 'FULL',
      index: true,
    },

    status: {
      type: String,
      enum: ['DRAFT', 'IN_PROGRESS', 'COMPLETED', 'APPROVED', 'POSTED', 'CANCELLED'],
      default: 'DRAFT',
      index: true,
    },

    startedBy: {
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

    startedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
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

module.exports = mongoose.model('StockCount', stockCountSchema);
