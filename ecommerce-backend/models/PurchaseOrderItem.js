const mongoose = require('mongoose');

const purchaseOrderItemSchema = new mongoose.Schema(
  {
    purchaseOrder: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PurchaseOrder',
      required: true,
      index: true,
    },
    variant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: true,
      index: true,
    },
    orderedQuantity: {
      type: Number,
      required: true,
      min: 1,
    },
    receivedQuantity: {
      type: Number,
      default: 0,
      min: 0,
    },
    unitCost: {
      type: Number,
      required: true,
      min: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      default: 0,
      min: 0,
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

purchaseOrderItemSchema.pre('validate', function preValidate(next) {
  if (Number(this.receivedQuantity || 0) > Number(this.orderedQuantity || 0)) {
    return next(new Error('receivedQuantity cannot exceed orderedQuantity'));
  }
  return next();
});

purchaseOrderItemSchema.index({ purchaseOrder: 1, variant: 1 }, { unique: true });

module.exports = mongoose.model('PurchaseOrderItem', purchaseOrderItemSchema);
