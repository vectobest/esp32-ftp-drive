import mongoose from 'mongoose';

const uploadSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true },
  originalName: String,
  size: Number,
  destination: { type: String, required: true },
  path: String,
  status: { type: String, enum: ['completed', 'failed'], required: true },
  error: String,
  durationMs: Number,
  startedAt: { type: Date, default: Date.now },
  completedAt: Date,
});
uploadSchema.index({ user: 1, startedAt: -1 });

export const Upload = mongoose.model('Upload', uploadSchema);
