const mongoose = require('mongoose');

const USER_ROLES = ['admin', 'gl'];

const userSchema = new mongoose.Schema(
  {
    username: {
      type: String,
      required: [true, 'Username is required'],
      trim: true,
      lowercase: true,
      minlength: [2, 'Username must be at least 2 characters'],
      maxlength: [40, 'Username cannot exceed 40 characters'],
    },
    name: {
      type: String,
      required: [true, 'Display name is required'],
      trim: true,
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    role: {
      type: String,
      required: true,
      enum: {
        values: USER_ROLES,
        message: 'Role must be either admin or gl',
      },
      default: 'gl',
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
    collection: 'users',
  }
);

userSchema.index({ username: 1 }, { unique: true });

module.exports = {
  User: mongoose.model('User', userSchema),
  USER_ROLES,
};
