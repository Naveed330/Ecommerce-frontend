const mongoose = require('mongoose');

// Storefront customer review. One review per customer per product (editing replaces it).
const productReviewSchema = new mongoose.Schema(
  {
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true, index: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', required: true, index: true },
    authorName: { type: String, required: true, trim: true, maxlength: 80 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    title: { type: String, default: '', trim: true, maxlength: 120 },
    comment: { type: String, default: '', trim: true, maxlength: 2000 },
    // True when the customer has a paid/delivered store order containing this product.
    isVerifiedPurchase: { type: Boolean, default: false },
    status: { type: String, enum: ['PUBLISHED', 'HIDDEN'], default: 'PUBLISHED', index: true },
  },
  { timestamps: true },
);

productReviewSchema.index({ product: 1, customer: 1 }, { unique: true });
productReviewSchema.index({ product: 1, status: 1, createdAt: -1 });

module.exports = mongoose.models.ProductReview || mongoose.model('ProductReview', productReviewSchema);
