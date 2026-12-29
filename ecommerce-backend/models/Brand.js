const mongoose = require('mongoose');

const brandSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      maxlength: 150,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },

    description: {
      type: String,
      default: '',
      trim: true,
    },

    logoUrl: {
      type: String,
      default: null,
    },

    logoKey: {
      type: String,
      default: null,
      select: false,
    },

    website: {
      type: String,
      default: null,
      trim: true,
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

    sortOrder: {
      type: Number,
      default: 0,
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('Brand', brandSchema);

