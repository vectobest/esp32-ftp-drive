import mongoose from 'mongoose';
import { Activity } from '../models/Activity.js';
import { Upload } from '../models/Upload.js';
import { Starred } from '../models/Starred.js';
import * as files from '../services/fileService.js';
import { cleanPath, baseName } from '../utils/pathUtils.js';
import { kindOf } from '../utils/fileTypes.js';
import { badRequest, notFound } from '../utils/ApiError.js';
import { ok } from '../utils/respond.js';

/** Latest action per path for this user; paths whose last action removed them are dropped. */
export async function recent(req, res) {
  const rows = await Activity.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(String(req.user._id)) } },
    { $sort: { at: -1 } },
    { $group: { _id: '$path', last: { $first: '$$ROOT' } } },
    { $replaceRoot: { newRoot: '$last' } },
    { $match: { action: { $nin: ['trash', 'delete'] } } },
    { $sort: { at: -1 } },
    { $limit: 60 },
  ]);
  ok(res, rows.map((r) => ({
    id: r._id, path: r.path, name: r.name || baseName(r.path), isDirectory: r.isDirectory, size: r.size ?? null,
    action: r.action, at: r.at, kind: kindOf(r.name || baseName(r.path), r.isDirectory),
  })));
}

export async function uploads(req, res) {
  const limit = Math.min(Number(req.query.limit) || 100, 500);
  const rows = await Upload.find({ user: req.user._id }).sort({ startedAt: -1 }).limit(limit).lean();
  ok(res, rows.map((u) => ({
    id: u._id, name: u.name, size: u.size, destination: u.destination, path: u.path, status: u.status,
    error: u.error, startedAt: u.startedAt, completedAt: u.completedAt, durationMs: u.durationMs, kind: kindOf(u.name, false),
  })));
}

export async function starredList(req, res) {
  const rows = await Starred.find({ user: req.user._id }).sort({ createdAt: -1 }).lean();
  ok(res, rows.map((s) => ({
    id: s._id, path: s.path, name: s.name, isDirectory: s.isDirectory, starredAt: s.createdAt, kind: kindOf(s.name, s.isDirectory),
  })));
}

export async function star(req, res) {
  const p = cleanPath(req.body?.path);
  if (p === '/') throw badRequest('Cannot star the root folder');
  const entry = await files.stat(p);
  if (!entry) throw notFound('That item no longer exists on the drive');
  const doc = await Starred.findOneAndUpdate(
    { user: req.user._id, path: p },
    { $setOnInsert: { name: entry.name, isDirectory: entry.isDirectory } },
    { upsert: true, new: true }
  );
  ok(res, { id: doc._id, path: p }, 'Added to Starred', 201);
}

/** DELETE /api/starred/:id — :id is the record id, or use ?path= to unstar by path. */
export async function unstar(req, res) {
  const filter = { user: req.user._id };
  if (req.params.id && req.params.id !== 'by-path') filter._id = req.params.id;
  else filter.path = cleanPath(req.query.path);
  const r = await Starred.deleteOne(filter);
  if (!r.deletedCount) throw notFound('Not starred');
  ok(res, null, 'Removed from Starred');
}

export async function trashList(_req, res) {
  ok(res, await files.listTrash());
}

const ids = (v) => {
  if (!Array.isArray(v) || !v.length) throw badRequest('ids must be a non-empty array');
  return v.map(String);
};

export async function trashRestore(req, res) {
  const r = await files.restore(ids(req.body?.ids), req.user._id);
  res.status(r.restored.length ? (r.failed.length ? 207 : 200) : 502).json({
    success: !r.failed.length, message: `${r.restored.length} item(s) restored`, data: r,
  });
}

export async function trashDeleteOne(req, res) {
  const r = await files.deleteForever([req.params.id], req.user._id);
  if (!r.deleted.length && !r.failed.length) throw notFound('Not in Trash');
  if (r.failed.length) return res.status(502).json({ success: false, message: r.failed[0].error, data: r });
  ok(res, r, 'Deleted forever');
}

export async function trashEmpty(req, res) {
  const r = await files.deleteForever(null, req.user._id);
  res.status(r.failed.length ? 207 : 200).json({
    success: !r.failed.length, message: `${r.deleted.length} item(s) deleted forever`, data: r,
  });
}
