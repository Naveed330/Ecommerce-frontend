
const mongoose = require('mongoose');

const userWarehouseSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },

    warehouse: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Warehouse',
      required: true,
      index: true,
    },

    isDefault: {
      type: Boolean,
      default: false,
    },

    status: {
      type: String,
      enum: ['ACTIVE', 'INACTIVE'],
      default: 'ACTIVE',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

userWarehouseSchema.index(
  {
    user: 1,
    warehouse: 1,
  },
  {
    unique: true,
  }
);

userWarehouseSchema.index(
  {
    user: 1,
    isDefault: 1,
  },
  {
    unique: true,
    partialFilterExpression: {
      isDefault: true,
    },
  }
);

module.exports = mongoose.model(
  'UserWarehouse',
  userWarehouseSchema
);

