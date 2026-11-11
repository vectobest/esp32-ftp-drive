/*
  All FTP traffic to the ESP32 goes through this module.

  SimpleFTPServer on the ESP32 serves ONE client session at a time, so this module keeps a
  single basic-ftp Client and runs every operation through a FIFO queue. The connection is
  opened lazily and closed after FTP_IDLE_CLOSE_MS of inactivity so the device is free for
  other FTP clients (e.g. FileZilla on the LAN).
*/
import { Client, FileType } from 'basic-ftp';
import { env } from '../config/env.js';
import { ApiError, deviceUnavailable, notFound, conflict } from '../utils/ApiError.js';
import { getTarget, onTargetChange } from './deviceTarget.js';

let client = null;
let queue = Promise.resolve();
let idleTimer = null;
let pending = 0;

const NETWORK_CODES = new Set(['ECONNREFUSED', 'ETIMEDOUT', 'EHOSTUNREACH', 'ENETUNREACH', 'ECONNRESET', 'EPIPE', 'ENOTFOUND', 'EAI_AGAIN']);

function isConnectionError(err) {
  if (!err) return false;
  if (NETWORK_CODES.has(err.code)) return true;
  const msg = String(err.message || '');
  return /timeout|closed|socket|ECONN|not connected|transfer strategies/i.test(msg) && typeof err.code !== 'number';
}

function translate(err, context) {
  if (err instanceof ApiError) return err;
  if (isConnectionError(err)) {
    return deviceUnavailable(`Lost connection to the ESP32 drive while trying to ${context}`);
  }
  if (typeof err.code === 'number') {
    if (err.code === 530) return new ApiError(502, 'ESP32 rejected the FTP login. Check FTP_USER / FTP_PASSWORD.', 'FTP_AUTH');
    if (err.code === 550) return notFound(`Not found or not permitted on device (${context})`);
    if (err.code === 552 || err.code === 452) return new ApiError(507, 'Not enough space on the SD card', 'NO_SPACE');
    if (err.code === 553) return conflict(`Device refused the name (${context})`);
    return new ApiError(502, `FTP error ${err.code} while trying to ${context}: ${err.message}`, 'FTP_ERROR');
  }
  return new ApiError(500, `Unexpected error while trying to ${context}: ${err.message}`);
}

export async function connectToNAS() {
  if (client && !client.closed) return client;
  const { host, ftpPort } = getTarget();
  if (!host) throw deviceUnavailable('No device address configured (DEVICE_HOST)');
  client = new Client(env.ftpTimeoutMs);
  client.ftp.verbose = process.env.FTP_VERBOSE === 'true';
  // The ESP32 sends a passive address; trust it (it is the device's own LAN IP).
  await client.access({ host, port: ftpPort, user: env.ftpUser, password: env.ftpPassword, secure: false });
  return client;
}

export function disconnectFromNAS() {
  clearTimeout(idleTimer);
  if (client) {
    client.close();
    client = null;
  }
}

onTargetChange(() => disconnectFromNAS());

function scheduleIdleClose() {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (pending === 0) disconnectFromNAS();
  }, env.ftpIdleCloseMs);
}

/**
 * Run fn(client) exclusively. Idempotent operations are retried once on a fresh connection
 * if the first attempt dies on a network error (stale socket after the ESP32 rebooted, etc).
 */
function run(context, fn, { retry = false } = {}) {
  pending++;
  clearTimeout(idleTimer);
  const task = queue.then(async () => {
    try {
      try {
        return await fn(await connectToNAS());
      } catch (err) {
        if (!retry || !isConnectionError(err)) throw err;
        disconnectFromNAS();
        return await fn(await connectToNAS());
      }
    } catch (err) {
      if (isConnectionError(err)) disconnectFromNAS();
      throw translate(err, context);
    } finally {
      pending--;
      scheduleIdleClose();
    }
  });
  queue = task.catch(() => {});
  return task;
}

const toEntry = (dir, info) => ({
  name: info.name,
  path: dir === '/' ? `/${info.name}` : `${dir}/${info.name}`,
  isDirectory: info.type === FileType.Directory,
  size: info.type === FileType.Directory ? null : info.size,
  // FAT has no reliable time until the ESP32 has synced NTP; anything before 2000 is a default stamp.
  modifiedAt: info.modifiedAt && info.modifiedAt.getFullYear() >= 2000 ? info.modifiedAt.toISOString() : null,
});

export function listFiles(dir) {
  return run(`list ${dir}`, async (c) => {
    const items = await c.list(dir);
    return items.filter((i) => i.name !== '.' && i.name !== '..').map((i) => toEntry(dir, i));
  }, { retry: true });
}

/** Upload a readable stream (or local file path). Reports bytes via onProgress. */
export function uploadFile(source, destination, onProgress) {
  return run(`upload ${destination}`, async (c) => {
    if (onProgress) c.trackProgress((info) => onProgress(info.bytes));
    try {
      await c.uploadFrom(source, destination);
    } finally {
      c.trackProgress();
    }
  });
}

/** Stream a remote file into a writable (e.g. an Express response). */
export function downloadFile(remotePath, writable) {
  return run(`download ${remotePath}`, (c) => c.downloadTo(writable, remotePath));
}

/** Read a small remote file fully into memory (used for text/CSV preview). */
export function readSmallFile(remotePath, maxBytes) {
  return run(`read ${remotePath}`, async (c) => {
    const size = await c.size(remotePath);
    if (size > maxBytes) throw new ApiError(413, 'File is too large to preview; download it instead', 'TOO_LARGE');
    const chunks = [];
    const { Writable } = await import('node:stream');
    const sink = new Writable({ write(chunk, _e, cb) { chunks.push(chunk); cb(); } });
    await c.downloadTo(sink, remotePath);
    return Buffer.concat(chunks);
  });
}

export function fileSize(remotePath) {
  return run(`stat ${remotePath}`, (c) => c.size(remotePath), { retry: true });
}

export function createFolder(remotePath) {
  return run(`create folder ${remotePath}`, (c) => c.send(`MKD ${remotePath}`));
}

export function renameFile(oldPath, newPath) {
  return run(`rename ${oldPath}`, (c) => c.rename(oldPath, newPath));
}

export function deleteFile(remotePath, isDirectory) {
  return run(`delete ${remotePath}`, async (c) => {
    if (isDirectory) await c.removeDir(remotePath);
    else await c.remove(remotePath);
  });
}

/** Best-effort delete that never throws (cleanup of partial uploads). */
export async function tryDelete(remotePath) {
  try {
    await run(`cleanup ${remotePath}`, (c) => c.remove(remotePath, true));
  } catch {
    /* ignore */
  }
}

export const queueDepth = () => pending;

// Device HTTP calls live in deviceService; re-exported here so the FTP module offers the
// full NAS surface described in the spec.
export { getDeviceStatus, getStorageInfo } from './deviceService.js';
