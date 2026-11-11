import * as device from '../services/deviceService.js';
import { getTarget, updateTarget } from '../services/deviceTarget.js';
import { queueDepth } from '../services/ftpService.js';
import { badRequest } from '../utils/ApiError.js';
import { ok } from '../utils/respond.js';

export async function status(_req, res) {
  const s = await device.getDeviceStatus();
  ok(res, { ...s, ftpQueue: queueDepth() }, s.connected ? 'Device online' : 'Device offline');
}

export async function storage(_req, res) {
  ok(res, await device.getStorageInfo());
}

export async function info(_req, res) {
  ok(res, await device.getDeviceInfo());
}

export const getConfig = (_req, res) => ok(res, getTarget());

const HOST = /^[a-zA-Z0-9.-]{1,253}$/;
export async function updateConfig(req, res) {
  const { label, host, httpPort, ftpPort } = req.body || {};
  const patch = {};
  if (label !== undefined) patch.label = String(label).trim().slice(0, 60);
  if (host !== undefined) {
    if (!HOST.test(host)) throw badRequest('Host must be an IP address or hostname');
    patch.host = host;
  }
  for (const [k, v] of Object.entries({ httpPort, ftpPort })) {
    if (v === undefined) continue;
    const n = Number(v);
    if (!Number.isInteger(n) || n < 1 || n > 65535) throw badRequest(`${k} must be 1-65535`);
    patch[k] = n;
  }
  ok(res, await updateTarget(patch), 'Device settings saved');
}
