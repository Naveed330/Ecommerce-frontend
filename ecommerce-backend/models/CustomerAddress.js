const mongoose = require('mongoose');

const customerAddressSchema = new mongoose.Schema(
  {
    customer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      required: true,
      index: true,
    },
    firstName: {
      type: String,
      trim: true,
      default: '',
    },
    lastName: {
      type: String,
      trim: true,
      default: '',
    },
    company: {
      type: String,
      trim: true,
      default: '',
    },
    addressLine1: {
      type: String,
      required: true,
      trim: true,
    },
    addressLine2: {
      type: String,
      default: '',
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    state: {
      type: String,
      default: '',
      trim: true,
    },
    country: {
      type: String,
      required: true,
      trim: true,
    },
    postalCode: {
      type: String,
      required: true,
      trim: true,
    },
    phone: {
      type: String,
      default: '',
      trim: true,
    },
    type: {
      type: String,
      enum: ['SHIPPING', 'BILLING', 'BOTH'],
      default: 'SHIPPING',
      index: true,
    },
    isDefaultShipping: {
      type: Boolean,
      default: false,
    },
    isDefaultBilling: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

customerAddressSchema.index(
  { customer: 1, isDefaultShipping: 1 },
  { unique: true, sparse: true, partialFilterExpression: { isDefaultShipping: true } }
);

customerAddressSchema.index(
  { customer: 1, isDefaultBilling: 1 },
  { unique: true, sparse: true, partialFilterExpression: { isDefaultBilling: true } }
);

module.exports = mongoose.model('CustomerAddress', customerAddressSchema);
