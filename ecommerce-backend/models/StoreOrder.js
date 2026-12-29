const mongoose = require('mongoose');

// Guest storefront order. New card/wallet payments use Stripe and cash is collected on delivery.
const storeOrderItemSchema = new mongoose.Schema(
  {
    // Null for the storefront's built-in demo products, which are identified by productKey instead.
    product: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', default: null },
    productKey: { type: String, default: '', trim: true },
    slug: { type: String, default: '', trim: true },
    variant: { type: mongoose.Schema.Types.ObjectId, ref: 'ProductVariant', default: null },
    name: { type: String, required: true, trim: true },
    variantLabel: { type: String, default: '', trim: true },
    image: { type: String, default: '' },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    lineTotal: { type: Number, required: true, min: 0 },
    // Warehouses the line's stock was reserved from (see services/storeOrderStockService.js).
    allocations: {
      type: [
        {
          _id: false,
          warehouse: { type: mongoose.Schema.Types.ObjectId, ref: 'Warehouse', required: true },
          quantity: { type: Number, required: true, min: 1 },
        },
      ],
      default: [],
    },
  },
  { _id: false },
);

const ORDER_STATUSES = [
  'PENDING_PAYMENT',
  'CONFIRMED',
  'PROCESSING',
  'SHIPPED',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
  'CANCELLED',
];

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    note: { type: String, default: '', trim: true, maxlength: 500 },
    // 'system' | 'customer' | 'admin'
    actor: { type: String, default: 'system' },
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const storeOrderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true, index: true },
    // Random secret handed to the browser so guests can read/update only their own order.
    accessToken: { type: String, required: true, select: false },
    // Set when the shopper was signed in at checkout; guest orders stay null.
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null, index: true },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
    shippingAddress: {
      fullName: { type: String, required: true, trim: true, maxlength: 120 },
      phone: { type: String, required: true, trim: true, maxlength: 40 },
      street: { type: String, required: true, trim: true, maxlength: 250 },
      country: { type: String, default: '', trim: true, maxlength: 120 },
      city: { type: String, default: '', trim: true, maxlength: 120 },
      area: { type: String, default: '', trim: true, maxlength: 120 },
      notes: { type: String, default: '', trim: true, maxlength: 500 },
    },
    items: { type: [storeOrderItemSchema], default: [] },
    currency: { type: String, default: 'AED', uppercase: true },
    subtotal: { type: Number, required: true, min: 0 },
    discount: { type: Number, default: 0, min: 0 },
    promoCode: { type: String, default: null },
    shipping: { type: Number, default: 0, min: 0 },
    tax: { type: Number, default: 0, min: 0 },
    // Payment-method surcharge, e.g. the cash-on-delivery fee.
    paymentFee: { type: Number, default: 0, min: 0 },
    grandTotal: { type: Number, required: true, min: 0 },
    orderStatus: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'PENDING_PAYMENT',
      index: true,
    },
    statusHistory: { type: [statusHistorySchema], default: [] },
    fulfillment: {
      carrier: { type: String, default: '', trim: true, maxlength: 80 },
      trackingNumber: { type: String, default: '', trim: true, maxlength: 120 },
      shippedAt: { type: Date, default: null },
      deliveredAt: { type: Date, default: null },
    },
    cancelledAt: { type: Date, default: null },
    cancelReason: { type: String, default: '', trim: true, maxlength: 500 },
    // NONE → RESERVED (confirmed/paid) → ISSUED (shipped) | RELEASED (cancelled). SHORTFALL = could not reserve all lines.
    stockStatus: {
      type: String,
      enum: ['NONE', 'RESERVING', 'RESERVED', 'SHORTFALL', 'ISSUED', 'RELEASED'],
      default: 'NONE',
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ['PENDING', 'PROCESSING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED'],
      default: 'PENDING',
      index: true,
    },
    payment: {
      provider: { type: String, enum: ['STRIPE', 'TABBY', 'TAMARA', 'PAYPAL', 'COD'], default: 'STRIPE' },
      paymentIntentId: { type: String, default: null, index: true },
      status: { type: String, default: null },
      amount: { type: Number, default: 0 },
      paymentMethodType: { type: String, default: null },
      nickname: { type: String, default: '', trim: true, maxlength: 60 },
      lastError: { type: String, default: null },
      paidAt: { type: Date, default: null },
    },
  },
  { timestamps: true },
);

storeOrderSchema.index({ customer: 1, createdAt: -1 });
storeOrderSchema.index({ email: 1, createdAt: -1 });

storeOrderSchema.statics.ORDER_STATUSES = ORDER_STATUSES;

module.exports = mongoose.models.StoreOrder || mongoose.model('StoreOrder', storeOrderSchema);
