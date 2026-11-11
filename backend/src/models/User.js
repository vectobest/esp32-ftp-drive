import mongoose from 'mongoose';

// Accounts sign in with email + password, with Google, or both.
const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, select: false },
    hasPassword: { type: Boolean, default: false },
    googleId: { type: String, unique: true, sparse: true },
    avatarUrl: String,
    role: { type: String, enum: ['admin', 'user'], default: 'user' },
    // Bumped on logout / password change to invalidate every issued token.
    tokenVersion: { type: Number, default: 0 },
    lastLoginAt: Date,
  },
  { timestamps: true }
);

userSchema.methods.toPublic = function () {
  return {
    id: this._id, name: this.name, email: this.email, role: this.role, createdAt: this.createdAt,
    avatarUrl: this.avatarUrl || null, hasPassword: !!this.hasPassword, google: !!this.googleId,
  };
};

export const User = mongoose.model('User', userSchema);
