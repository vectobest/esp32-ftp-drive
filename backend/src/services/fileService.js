/*
  Drive logic on top of ftpService: naming rules, trash, starred/activity bookkeeping,
  search index. Every write goes to the SD card first; MongoDB is updated only after the
  device confirmed the operation.
*/
import fs from 'node:fs';
import * as ftp from './ftpService.js';
import { freeBytesOrNull } from './deviceService.js';
import { Activity } from '../models/Activity.js';
import { Starred } from '../models/Starred.js';
import { TrashItem } from '../models/TrashItem.js';
import { Upload } from '../models/Upload.js';
import { ApiError, badRequest, conflict, notFound } from '../utils/ApiError.js';
import {
  TRASH_DIR, PART_SUFFIX, sanitizeName, joinPath, parentOf, baseName, withSuffix, isHiddenEntry,
} from '../utils/pathUtils.js';
import { kindOf } from '../utils/fileTypes.js';

const decorate = (e) => ({ ...e, kind: kindOf(e.name, e.isDirectory) });
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export async function list(dir, userId) {
  const entries = (await ftp.listFiles(dir)).filter((e) => !isHiddenEntry(dir, e.name)).map(decorate);
  const starred = await Starred.find({ user: userId, path: { $in: entries.map((e) => e.path) } }, 'path').lean();
  const starSet = new Set(starred.map((s) => s.path));
  index.mergeDirectory(dir, entries);
  return entries.map((e) => ({ ...e, starred: starSet.has(e.path) }));
}

/** Find an entry by listing its parent. Returns null if it does not exist. */
export async function stat(p) {
  if (p === '/') return { name: '', path: '/', isDirectory: true, size: null, modifiedAt: null, kind: 'folder' };
  let siblings;
  try {
    siblings = await ftp.listFiles(parentOf(p));
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
  const hit = siblings.find((e) => e.name === baseName(p));
  return hit ? decorate(hit) : null;
}

async function requireEntry(p) {
  const e = await stat(p);
  if (!e) throw notFound(`"${p}" does not exist on the drive`);
  return e;
}

/** Pick a free name in dir: name, name (1), name (2)... */
async function freeName(dir, name, existing) {
  const taken = existing ?? new Set((await ftp.listFiles(dir)).map((e) => e.name.toLowerCase()));
  if (!taken.has(name.toLowerCase())) return name;
  for (let i = 1; i < 1000; i++) {
    const candidate = withSuffix(name, i);
    if (!taken.has(candidate.toLowerCase())) return candidate;
  }
  throw conflict('Too many files with the same name');
}

async function repointPaths(oldPath, newPath) {
  const re = new RegExp('^' + escapeRegex(oldPath) + '(/|$)');
  const swap = (p) => newPath + p.slice(oldPath.length);
  for (const Model of [Starred, Activity]) {
    const docs = await Model.find({ path: re }, 'path').lean();
    if (!docs.length) continue;
    await Model.bulkWrite(
      docs.map((d) => ({ updateOne: { filter: { _id: d._id }, update: { $set: { path: swap(d.path) } } } })),
      { ordered: false }
    ).catch(() => {}); // unique (user,path) clashes on Starred are harmless
  }
}

const log = (userId, action, entry, extra = {}) =>
  Activity.create({
    user: userId, action, path: entry.path, name: entry.name,
    isDirectory: !!entry.isDirectory, size: entry.size ?? undefined, ...extra,
  }).catch((e) => console.warn('[activity] not recorded:', e.message));

// ------------------------------------------------------------------ folders / rename

export async function createFolder(dir, rawName, userId) {
  const name = sanitizeName(rawName);
  const parent = await requireEntry(dir);
  if (!parent.isDirectory) throw badRequest('Destination is not a folder');
  const siblings = await ftp.listFiles(dir);
  if (siblings.some((e) => e.name.toLowerCase() === name.toLowerCase()))
    throw conflict(`"${name}" already exists in this folder`);
  const path = joinPath(dir, name);
  await ftp.createFolder(path);
  const entry = { name, path, isDirectory: true, size: null };
  index.invalidate();
  log(userId, 'create_folder', entry);
  return decorate({ ...entry, modifiedAt: null });
}

export async function rename(oldPath, rawName, userId) {
  if (oldPath === '/') throw badRequest('Cannot rename the root folder');
  const name = sanitizeName(rawName);
  const entry = await requireEntry(oldPath);
  const dir = parentOf(oldPath);
  const newPath = joinPath(dir, name);
  if (newPath === oldPath) return entry;
  const siblings = await ftp.listFiles(dir);
  // FAT is case-insensitive: allow "a.txt" -> "A.txt", refuse clashing with another entry.
  if (siblings.some((e) => e.name.toLowerCase() === name.toLowerCase() && e.name !== entry.name))
    throw conflict(`"${name}" already exists in this folder`);
  await ftp.renameFile(oldPath, newPath);
  await repointPaths(oldPath, newPath);
  index.invalidate();
  log(userId, 'rename', { ...entry, name, path: newPath }, { fromPath: oldPath });
  return decorate({ ...entry, name, path: newPath });
}

// ------------------------------------------------------------------ upload

/**
 * files: multer disk files. Each is written to "<name>.part" first and renamed once the
 * device acknowledged the whole transfer, so an interrupted upload never looks complete.
 */
export async function upload(dir, files, userId) {
  const parent = await requireEntry(dir);
  if (!parent.isDirectory) throw badRequest('Destination is not a folder');

  const total = files.reduce((s, f) => s + f.size, 0);
  const free = await freeBytesOrNull();
  if (free !== null && total > free)
    throw new ApiError(507, `Not enough space on the SD card (${total} bytes needed, ${free} free)`, 'NO_SPACE');

  const taken = new Set((await ftp.listFiles(dir)).map((e) => e.name.toLowerCase()));
  const results = [];
  for (const f of files) {
    const startedAt = new Date();
    let name;
    try {
      // Browsers send UTF-8 names but multer decodes them as latin1.
      const original = Buffer.from(f.originalname, 'latin1').toString('utf8');
      name = await freeName(dir, sanitizeName(original), taken);
      taken.add(name.toLowerCase());
      const finalPath = joinPath(dir, name);
      const partPath = finalPath + PART_SUFFIX;

      try {
        await ftp.uploadFile(fs.createReadStream(f.path), partPath);
        const written = await ftp.fileSize(partPath);
        if (written !== f.size) throw new ApiError(502, `Size mismatch after upload (${written} of ${f.size} bytes)`, 'INCOMPLETE');
        await ftp.renameFile(partPath, finalPath);
      } catch (err) {
        await ftp.tryDelete(partPath);
        throw err;
      }

      const entry = { name, path: finalPath, isDirectory: false, size: f.size };
      await Upload.create({
        user: userId, name, originalName: original, size: f.size, destination: dir, path: finalPath,
        status: 'completed', startedAt, completedAt: new Date(), durationMs: Date.now() - startedAt,
      });
      log(userId, 'upload', entry);
      results.push({ ...decorate(entry), status: 'completed' });
    } catch (err) {
      await Upload.create({
        user: userId, name: name || f.originalname, originalName: f.originalname, size: f.size,
        destination: dir, status: 'failed', error: err.message, startedAt, completedAt: new Date(),
      }).catch(() => {});
      results.push({ name: name || f.originalname, size: f.size, status: 'failed', error: err.message });
      // A dead device will fail every remaining file the same way; stop early.
      if (err.status === 503) break;
    } finally {
      fs.promises.unlink(f.path).catch(() => {});
    }
  }
  index.invalidate();
  return results;
}

// ------------------------------------------------------------------ download / preview

export async function prepareDownload(p) {
  const entry = await requireEntry(p);
  if (entry.isDirectory) throw badRequest('Folders cannot be downloaded directly');
  return entry;
}

export const recordAccess = (userId, action, entry) => log(userId, action, entry);

// ------------------------------------------------------------------ trash

export async function moveToTrash(paths, userId) {
  const done = [];
  const failed = [];
  for (const p of paths) {
    try {
      if (p === '/') throw badRequest('Cannot delete the root folder');
      const entry = await requireEntry(p);
      const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-');
      const trashPath = joinPath(TRASH_DIR, `${stamp}_${Math.random().toString(36).slice(2, 6)}_${entry.name}`);
      await ftp.renameFile(p, trashPath);
      await TrashItem.create({
        name: entry.name, originalPath: p, trashPath, isDirectory: entry.isDirectory,
        size: entry.size, deletedBy: userId,
      });
      const re = new RegExp('^' + escapeRegex(p) + '(/|$)');
      await Starred.deleteMany({ path: re });
      log(userId, 'trash', entry);
      done.push(p);
    } catch (err) {
      failed.push({ path: p, error: err.message });
      if (err.status === 503) break;
    }
  }
  index.invalidate();
  return { done, failed };
}

/** Lists trash records, dropping any whose file vanished from the card (deleted over FTP). */
export async function listTrash() {
  const items = await TrashItem.find().sort({ deletedAt: -1 }).populate('deletedBy', 'name email').lean();
  const onDevice = new Set((await ftp.listFiles(TRASH_DIR)).map((e) => e.path));
  const stale = items.filter((i) => !onDevice.has(i.trashPath));
  if (stale.length) await TrashItem.deleteMany({ _id: { $in: stale.map((s) => s._id) } });
  return items
    .filter((i) => onDevice.has(i.trashPath))
    .map((i) => ({
      id: i._id, name: i.name, originalPath: i.originalPath, isDirectory: i.isDirectory,
      size: i.size, deletedAt: i.deletedAt, deletedBy: i.deletedBy?.name || null,
      kind: kindOf(i.name, i.isDirectory),
    }));
}

async function ensureDirTree(dir) {
  if (dir === '/') return;
  const parts = dir.split('/').filter(Boolean);
  let cur = '';
  for (const part of parts) {
    cur += '/' + part;
    const e = await stat(cur);
    if (!e) await ftp.createFolder(cur);
    else if (!e.isDirectory) throw conflict(`Cannot restore: "${cur}" is now a file`);
  }
}

export async function restore(ids, userId) {
  const items = await TrashItem.find({ _id: { $in: ids } });
  if (!items.length) throw notFound('Nothing to restore');
  const restored = [];
  const failed = [];
  for (const item of items) {
    try {
      const dir = parentOf(item.originalPath);
      await ensureDirTree(dir);
      const name = await freeName(dir, item.name);
      const target = joinPath(dir, name);
      await ftp.renameFile(item.trashPath, target);
      await item.deleteOne();
      log(userId, 'restore', { name, path: target, isDirectory: item.isDirectory, size: item.size });
      restored.push(target);
    } catch (err) {
      failed.push({ id: item._id, name: item.name, error: err.message });
      if (err.status === 503) break;
    }
  }
  index.invalidate();
  return { restored, failed };
}

export async function deleteForever(ids, userId) {
  const items = ids ? await TrashItem.find({ _id: { $in: ids } }) : await TrashItem.find();
  const deleted = [];
  const failed = [];
  for (const item of items) {
    try {
      try {
        await ftp.deleteFile(item.trashPath, item.isDirectory);
      } catch (err) {
        if (err.status !== 404) throw err; // already gone from the card is fine
      }
      await item.deleteOne();
      log(userId, 'delete', { name: item.name, path: item.originalPath, isDirectory: item.isDirectory, size: item.size });
      deleted.push(String(item._id));
    } catch (err) {
      failed.push({ id: item._id, name: item.name, error: err.message });
      if (err.status === 503) break;
    }
  }
  return { deleted, failed };
}

// ------------------------------------------------------------------ search index

/*
  In-memory index of the whole card, built by walking directories over FTP. Rebuilt lazily
  when a search arrives and the index is older than INDEX_TTL or was invalidated by a write.
  Directory listings fetched for normal browsing are merged in as they happen.
*/
const INDEX_TTL = 5 * 60 * 1000;
const MAX_INDEX = 50000;
const index = {
  entries: new Map(), // path -> entry
  builtAt: 0,
  dirty: true,
  building: null,
  truncated: false,

  invalidate() { this.dirty = true; },

  mergeDirectory(dir, entries) {
    if (this.builtAt === 0) return;
    const prefix = dir === '/' ? '/' : dir + '/';
    for (const p of this.entries.keys())
      if (p.startsWith(prefix) && !p.slice(prefix.length).includes('/')) this.entries.delete(p);
    for (const e of entries) this.entries.set(e.path, e);
  },

  async build() {
    const next = new Map();
    const queue = ['/'];
    let truncated = false;
    while (queue.length) {
      const dir = queue.shift();
      const items = await ftp.listFiles(dir);
      for (const e of items) {
        if (isHiddenEntry(dir, e.name)) continue;
        next.set(e.path, decorate(e));
        if (e.isDirectory) queue.push(e.path);
        if (next.size >= MAX_INDEX) { truncated = true; queue.length = 0; break; }
      }
    }
    this.entries = next;
    this.truncated = truncated;
    this.builtAt = Date.now();
    this.dirty = false;
  },

  async ensure() {
    if (!this.dirty && Date.now() - this.builtAt < INDEX_TTL) return;
    if (!this.building) this.building = this.build().finally(() => { this.building = null; });
    await this.building;
  },
};

export async function search(query, userId, limit = 100) {
  const q = query.trim().toLowerCase();
  if (!q) return { results: [], indexedAt: null };
  await index.ensure();
  const results = [];
  for (const e of index.entries.values()) {
    if (e.name.toLowerCase().includes(q)) {
      results.push({ ...e, parent: parentOf(e.path) });
      if (results.length >= limit) break;
    }
  }
  results.sort((a, b) => (b.isDirectory - a.isDirectory) || a.name.localeCompare(b.name));
  const starred = new Set(
    (await Starred.find({ user: userId, path: { $in: results.map((r) => r.path) } }, 'path').lean()).map((s) => s.path)
  );
  return {
    results: results.map((r) => ({ ...r, starred: starred.has(r.path) })),
    indexedAt: new Date(index.builtAt).toISOString(),
    indexedCount: index.entries.size,
    truncated: index.truncated,
  };
}
