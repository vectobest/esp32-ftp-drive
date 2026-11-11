import mongoose from 'mongoose';

const starredSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    path: { type: String, required: true }, // device-relative, e.g. /Projects/report.pdf
    name: { type: String, required: true },
    isDirectory: { type: Boolean, default: false },
  },
  { timestamps: true }
);
starredSchema.index({ user: 1, path: 1 }, { unique: true });

export const Starred = mongoose.model('Starred', starredSchema);
