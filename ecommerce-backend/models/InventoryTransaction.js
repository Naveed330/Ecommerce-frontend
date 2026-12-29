const mongoose = require('mongoose');

const inventoryTransactionSchema = new mongoose.Schema(
  {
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

    type: {
      type: String,
      enum: [
        'OPENING_BALANCE',
        'PURCHASE_RECEIPT',
        'PURCHASE',
        'SALE',
        'SALES_RETURN',
        'PURCHASE_RETURN',
        'RETURN',
        'RESERVATION',
        'RELEASE_RESERVATION',
        'ADJUSTMENT',
        'TRANSFER_IN',
        'TRANSFER_OUT',
        'DAMAGE',
        'LOSS',
        'FOUND',
        'COUNT_ADJUSTMENT',
      ],
      required: true,
      index: true,
    },

    quantity: {
      type: Number,
      required: true,
      default: 0,
    },

    unitCost: {
      type: Number,
      default: 0,
      min: 0,
    },

    totalCost: {
      type: Number,
      default: 0,
      min: 0,
    },

    balanceBefore: {
      type: Number,
      required: true,
      min: 0,
    },

    balanceAfter: {
      type: Number,
      required: true,
      min: 0,
    },

    referenceType: {
      type: String,
      // enum: [
      //   'PRODUCT_SETUP',
      //   'PURCHASE_ORDER',
      //   'GOODS_RECEIPT',
      //   'PURCHASE_RECEIPT',
      //   'ORDER',
      //   'SALES_ORDER',
      //   'DELIVERY',
      //   'RETURN',
      //   'STOCK_TRANSFER',
      //   'STOCK_ADJUSTMENT',
      //   'CYCLE_COUNT',
      // ],
      default: null,
    },

    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
      index: true,
    },

    reason: {
      type: String,
      default: '',
      trim: true,
    },

    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    notes: {
      type: String,
      default: '',
      trim: true,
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

inventoryTransactionSchema.index({
  variant: 1,
  warehouse: 1,
  createdAt: -1,
});

inventoryTransactionSchema.index({
  referenceType: 1,
  referenceId: 1,
});

inventoryTransactionSchema.index({
  type: 1,
  createdAt: -1,
});

module.exports = mongoose.model('InventoryTransaction', inventoryTransactionSchema);