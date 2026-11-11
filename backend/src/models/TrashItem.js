import mongoose from 'mongoose';

// Trash is shared across users because the drive itself is shared.
const trashSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    originalPath: { type: String, required: true },
    trashPath: { type: String, required: true, unique: true },
    isDirectory: { type: Boolean, default: false },
    size: { type: Number, default: null },
    deletedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    deletedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

export const TrashItem = mongoose.model('TrashItem', trashSchema);
