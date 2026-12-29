const mongoose = require('mongoose');

// A merchandising list such as "New Arrival", "Recommended" or "Packages".
// `key` is the stable, unique identifier the storefront uses (e.g. /store/collection/new-arrival).
const productCollectionSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    nameAr: { type: String, default: '', trim: true, maxlength: 80 },
    key: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 60,
      match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    },
    description: { type: String, default: '', trim: true, maxlength: 300 },
    descriptionAr: { type: String, default: '', trim: true, maxlength: 300 },
    isActive: { type: Boolean, default: true, index: true },
    // Shown as a product row on the storefront home page.
    showOnHome: { type: Boolean, default: true },
    homeLimit: { type: Number, default: 12, min: 1, max: 50 },
    layout: { type: String, enum: ['carousel', 'grid'], default: 'carousel' },
    // Order of products inside the collection on the storefront.
    sort: { type: String, enum: ['manual', 'newest', 'price_asc', 'price_desc', 'rating'], default: 'newest' },
    // Used by sort = 'manual'; products not listed here follow, newest first.
    productOrder: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Product' }], default: [] },
    sortOrder: { type: Number, default: 0, index: true },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true },
);

module.exports = mongoose.models.ProductCollection
  || mongoose.model('ProductCollection', productCollectionSchema);
