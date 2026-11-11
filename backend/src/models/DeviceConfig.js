import mongoose from 'mongoose';

// Single document (key: "default"). Credentials stay in .env; only addressing lives here.
const deviceConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'default', unique: true },
    label: { type: String, default: 'ESP32-S3 NAS' },
    host: String,
    httpPort: Number,
    ftpPort: Number,
  },
  { timestamps: true }
);

export const DeviceConfig = mongoose.model('DeviceConfig', deviceConfigSchema);
