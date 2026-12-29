const mongoose = require('mongoose');

const stockReservationSchema = new mongoose.Schema(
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
      min: 1,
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

    referenceType: {
      type: String,
      enum: ['SALES_ORDER', 'POS_ORDER', 'DELIVERY'],
      required: true,
      index: true,
    },

    referenceId: {
      type: mongoose.Schema.Types.ObjectId,
      required() {
        return ['SALES_ORDER', 'POS_ORDER', 'DELIVERY'].includes(this.referenceType);
      },
      default: null,
      index: true,
    },

    status: {
      type: String,
      enum: ['ACTIVE', 'RELEASED', 'FULFILLED', 'CANCELLED'],
      default: 'ACTIVE',
      index: true,
    },

    reservedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: false,
      default: null,
      index: true,
    },

    reservedByCustomer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: false,
      default: null,
      index: true,
    },

    expiresAt: {
      type: Date,
      default: null,
      index: true,
    },

    releasedAt: {
      type: Date,
      default: null,
    },

    fulfilledAt: {
      type: Date,
      default: null,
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

stockReservationSchema.pre('validate', function nextHook(next) {
  if (this.reservedQuantity > this.quantity) {
    return next(new Error('reservedQuantity cannot exceed quantity'));
  }

  this.availableQuantity = Math.max(0, Number(this.quantity || 0) - Number(this.reservedQuantity || 0));
  return next();
});

stockReservationSchema.index({
  variant: 1,
  warehouse: 1,
  status: 1,
});

stockReservationSchema.index({
  reservedBy: 1,
  status: 1,
});

module.exports = mongoose.model('StockReservation', stockReservationSchema);
