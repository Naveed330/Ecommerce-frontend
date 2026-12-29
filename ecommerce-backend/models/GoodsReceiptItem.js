const mongoose = require('mongoose');

const goodsReceiptItemSchema = new mongoose.Schema(
  {
    goodsReceipt: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'GoodsReceipt',
      required: true,
      index: true,
    },
    purchaseOrderItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'PurchaseOrderItem',
      required: true,
      index: true,
    },
    variant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: true,
      index: true,
    },
    receivedQuantity: {
      type: Number,
      required: true,
      min: 1,
    },
    unitCost: {
      type: Number,
      required: true,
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

goodsReceiptItemSchema.index({ goodsReceipt: 1, purchaseOrderItem: 1 }, { unique: true });

module.exports = mongoose.model('GoodsReceiptItem', goodsReceiptItemSchema);
