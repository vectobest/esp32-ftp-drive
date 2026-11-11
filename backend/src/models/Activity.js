import mongoose from 'mongoose';

export const ACTIONS = ['upload', 'download', 'preview', 'create_folder', 'rename', 'trash', 'restore', 'delete'];

const activitySchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  action: { type: String, enum: ACTIONS, required: true },
  path: { type: String, required: true, index: true },
  fromPath: String,
  name: String,
  isDirectory: { type: Boolean, default: false },
  size: Number,
  at: { type: Date, default: Date.now, index: true },
});

export const Activity = mongoose.model('Activity', activitySchema);
