const mongoose = require('mongoose');

const warehouseSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      index: true,
    },

    address: {
      addressLine1: {
        type: String,
        default: '',
        trim: true,
      },

      addressLine2: {
        type: String,
        default: '',
        trim: true,
      },

      city: {
        type: String,
        default: '',
        trim: true,
      },

      state: {
        type: String,
        default: '',
        trim: true,
      },

      country: {
        type: String,
        default: 'UAE',
        trim: true,
      },

      postalCode: {
        type: String,
        default: '',
        trim: true,
      },
    },

    phone: {
      type: String,
      default: null,
      trim: true,
    },

    imageUrl: {
      type: String,
      default: null,
      trim: true,
    },

    imageKey: {
      type: String,
      default: null,
      select: false,
    },

    coverImageUrl: {
      type: String,
      default: null,
      trim: true,
    },

    coverImageKey: {
      type: String,
      default: null,
      select: false,
    },

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'DELETED'],
      default: 'ACTIVE',
      index: true,
    },

    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Warehouse', warehouseSchema);
