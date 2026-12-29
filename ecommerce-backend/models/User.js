const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      trim: true
    },

    lastName: {
      type: String,
      trim: true
    },

    email: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
      required: true
    },

    phone: {
      type: String,
      trim: true
    },

    avatarUrl: {
      type: String,
      default: null,
      trim: true
    },

    avatarKey: {
      type: String,
      default: null,
      select: false
    },

    password: {
      type: String,
      required: true,
      select: false
    },

    status: {
      type: String,
      enum: ["ACTIVE", "INACTIVE", "BLOCKED", "DELETED"],
      default: "ACTIVE"
    },

    deletedAt: {
      type: Date,
      default: null
    },

    role: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Role"
    },

    lastLoginAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);

module.exports = User;