const mongoose = require('mongoose');

const Product = require('../models/Product');
const ProductReview = require('../models/ProductReview');
const StoreOrder = require('../models/StoreOrder');

const REVIEWABLE_ORDER_STATUSES = ['CONFIRMED', 'PROCESSING', 'SHIPPED', 'OUT_FOR_DELIVERY', 'DELIVERED'];

// Recomputes the denormalised rating fields on the product from its published reviews.
async function refreshProductRating(productId) {
  const [summary] = await ProductReview.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(String(productId)), status: 'PUBLISHED' } },
    { $group: { _id: '$product', average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);

  const ratingAverage = summary ? Math.round(summary.average * 10) / 10 : 0;
  const ratingCount = summary ? summary.count : 0;
  await Product.updateOne({ _id: productId }, { $set: { ratingAverage, ratingCount } });
  return { ratingAverage, ratingCount };
}

async function ratingDistribution(productId) {
  const rows = await ProductReview.aggregate([
    { $match: { product: new mongoose.Types.ObjectId(String(productId)), status: 'PUBLISHED' } },
    { $group: { _id: '$rating', count: { $sum: 1 } } },
  ]);
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  for (const row of rows) distribution[Math.round(row._id)] = row.count;
  return distribution;
}

// A purchase is "verified" when the customer has a paid or confirmed store order containing the product.
async function hasPurchased(customer, productId) {
  if (!customer) return false;
  const match = await StoreOrder.exists({
    $or: [{ customer: customer._id }, ...(customer.emailVerified ? [{ email: customer.email }] : [])],
    'items.product': productId,
    orderStatus: { $in: REVIEWABLE_ORDER_STATUSES },
  });
  return Boolean(match);
}

module.exports = {
  refreshProductRating,
  ratingDistribution,
  hasPurchased,
};
