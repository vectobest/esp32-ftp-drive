import { env } from '../config/env.js';
import { DeviceConfig } from '../models/DeviceConfig.js';

// Current address of the ESP32. Starts from .env, overridden by the DeviceConfig document.
const target = {
  label: 'ESP32-S3 NAS',
  host: env.deviceHost,
  httpPort: env.deviceHttpPort,
  ftpPort: env.deviceFtpPort,
};
const listeners = new Set();

export const getTarget = () => ({ ...target });
export const onTargetChange = (fn) => listeners.add(fn);

function apply(doc) {
  if (!doc) return;
  if (doc.label) target.label = doc.label;
  if (doc.host) target.host = doc.host;
  if (doc.httpPort) target.httpPort = doc.httpPort;
  if (doc.ftpPort) target.ftpPort = doc.ftpPort;
}

export async function loadTarget() {
  apply(await DeviceConfig.findOne({ key: 'default' }).lean());
  if (!target.host) console.warn('[device] DEVICE_HOST is not set; set it in .env or on the Settings page');
}

export async function updateTarget(patch) {
  const doc = await DeviceConfig.findOneAndUpdate({ key: 'default' }, { $set: patch }, { upsert: true, new: true }).lean();
  apply(doc);
  listeners.forEach((fn) => fn(getTarget()));
  return getTarget();
}
