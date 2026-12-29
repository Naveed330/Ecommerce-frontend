const mongoose = require('mongoose');

const customerAuthProviderSchema = new mongoose.Schema(
  {
    provider: {
      type: String,
      enum: ['LOCAL', 'GOOGLE'],
      required: true,
      index: true,
    },
    providerId: {
      type: String,
      default: null,
      trim: true,
    },
    email: {
      type: String,
      default: null,
      lowercase: true,
      trim: true,
    },
    profileImage: {
      type: String,
      default: null,
      trim: true,
    },
    profileImageKey: {
      type: String,
      default: null,
      select: false,
      trim: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const customerSchema = new mongoose.Schema(
  {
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
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    phone: {
      type: String,
      trim: true,
      default: '',
    },
    passwordHash: {
      type: String,
      default: null,
      select: false,
    },
    profileImage: {
      type: String,
      default: null,
      trim: true,
    },
    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE', 'BLOCKED', 'SUSPENDED'],
      default: 'ACTIVE',
      index: true,
    },
    emailVerified: {
      type: Boolean,
      default: false,
    },
    authProviders: {
      type: [customerAuthProviderSchema],
      default: [],
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    lastLoginAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

customerSchema.pre('save', function normalizeCustomer() {
  if (this.email) {
    this.email = this.email.toLowerCase().trim();
  }

  if (this.authProviders && Array.isArray(this.authProviders)) {
    this.authProviders = this.authProviders.map((provider) => ({
      ...provider,
      email: provider.email ? provider.email.toLowerCase().trim() : null,
      updatedAt: new Date(),
    }));
  }
});

customerSchema.index(
  { 'authProviders.providerId': 1 },
  { unique: true, partialFilterExpression: { 'authProviders.providerId': { $type: 'string' } } }
);

module.exports = mongoose.model('Customer', customerSchema);
