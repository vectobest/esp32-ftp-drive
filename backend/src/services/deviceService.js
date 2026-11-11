import axios from 'axios';
import { env } from '../config/env.js';
import { deviceUnavailable, ApiError } from '../utils/ApiError.js';
import { getTarget, onTargetChange } from './deviceTarget.js';

// Short cache so many browser tabs polling at once do not hammer the ESP32.
const CACHE_MS = 3000;
const cache = new Map();
let lastSeenAt = null;
onTargetChange(() => cache.clear());

async function callDevice(path) {
  const { host, httpPort } = getTarget();
  if (!host) throw deviceUnavailable('No device address configured (DEVICE_HOST)');
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.promise;

  const promise = axios
    .get(`http://${host}:${httpPort}${path}`, {
      timeout: env.deviceHttpTimeoutMs,
      headers: { 'X-Api-Key': env.deviceApiKey },
      validateStatus: () => true,
    })
    .then((res) => {
      if (res.status === 401) throw new ApiError(502, 'ESP32 rejected the API key (DEVICE_API_KEY)', 'DEVICE_AUTH');
      lastSeenAt = new Date();
      if (res.status >= 400 || !res.data?.success) {
        throw new ApiError(503, res.data?.message || `Device returned HTTP ${res.status}`, 'DEVICE_ERROR');
      }
      return res.data.data;
    })
    .catch((err) => {
      cache.delete(path);
      if (err instanceof ApiError) throw err;
      throw deviceUnavailable(`ESP32 not reachable at ${host}:${httpPort} (${err.code || err.message})`);
    });
  cache.set(path, { at: Date.now(), promise });
  return promise;
}

/** Never throws: returns a normalised status object the UI can always render. */
export async function getDeviceStatus() {
  const { host, httpPort, label } = getTarget();
  const base = { label, host, httpPort, checkedAt: new Date().toISOString(), lastSeenAt };
  try {
    const d = await callDevice('/api/status');
    return {
      ...base,
      connected: true,
      lastSeenAt,
      uptimeSeconds: d.uptimeSeconds,
      freeHeap: d.freeHeap,
      timeSynced: d.timeSynced,
      wifi: d.wifi,
      sd: d.sd,
      ftp: d.ftp,
    };
  } catch (err) {
    return { ...base, connected: false, error: err.message };
  }
}

export async function getStorageInfo() {
  const d = await callDevice('/api/storage');
  const total = Number(d.totalBytes) || 0;
  const used = Number(d.usedBytes) || 0;
  return {
    totalBytes: total,
    usedBytes: used,
    freeBytes: Math.max(total - used, 0),
    usedPercent: total ? Math.round((used / total) * 1000) / 10 : 0,
    cardSizeBytes: Number(d.cardSizeBytes) || null,
    cardType: d.cardType,
    fileSystem: d.fileSystem,
    checkedAt: new Date().toISOString(),
  };
}

export const getDeviceInfo = () => callDevice('/api/device/info');

/** Free bytes if known, else null (used for pre-upload checks). */
export async function freeBytesOrNull() {
  try {
    return (await getStorageInfo()).freeBytes;
  } catch {
    return null;
  }
}
