const mongoose = require('mongoose');

const inventoryBalanceSchema = new mongoose.Schema(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      index: true,
    },

    variant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: true,
      index: true,
    },

    warehouse: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true,
      index: true,
    },

    quantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },

    reservedQuantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },

    availableQuantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },

    reorderLevel: {
      type: Number,
      default: 0,
      min: 0,
    },

    safetyStock: {
      type: Number,
      default: 0,
      min: 0,
    },

    lowStockThreshold: {
      type: Number,
      default: 0,
      min: 0,
    },

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'BLOCKED'],
      default: 'ACTIVE',
      index: true,
    },

    isBlocked: {
      type: Boolean,
      default: false,
      index: true,
    },

    lastTransactionAt: {
      type: Date,
      default: null,
      index: true,
    },

    lastCountedAt: {
      type: Date,
      default: null,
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

inventoryBalanceSchema.pre('save', function preSave(next) {
  this.availableQuantity = Math.max(0, (Number(this.quantity) || 0) - (Number(this.reservedQuantity) || 0));
  if (typeof next === 'function') {
    return next();
  }
  return undefined;
});

inventoryBalanceSchema.index(
  {
    variant: 1,
    warehouse: 1,
  },
  {
    unique: true,
  }
);

inventoryBalanceSchema.index({
  product: 1,
  warehouse: 1,
  status: 1,
});

module.exports = mongoose.model('InventoryBalance', inventoryBalanceSchema);