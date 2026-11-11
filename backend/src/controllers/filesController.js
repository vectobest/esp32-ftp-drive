import * as files from '../services/fileService.js';
import * as ftp from '../services/ftpService.js';
import { signFileLink } from '../middleware/auth.js';
import { cleanPath } from '../utils/pathUtils.js';
import { mimeOf, kindOf } from '../utils/fileTypes.js';
import { ApiError, badRequest } from '../utils/ApiError.js';
import { ok } from '../utils/respond.js';

export async function list(req, res) {
  const dir = cleanPath(req.query.path);
  ok(res, { path: dir, items: await files.list(dir, req.user._id) });
}

export async function details(req, res) {
  const p = cleanPath(req.query.path);
  const entry = await files.stat(p);
  if (!entry) throw new ApiError(404, 'Not found', 'NOT_FOUND');
  ok(res, entry);
}

export async function upload(req, res) {
  const dir = cleanPath(req.body?.path);
  if (!req.files?.length) throw badRequest('No files received (field name must be "files")');
  const results = await files.upload(dir, req.files, req.user._id);
  const failed = results.filter((r) => r.status === 'failed');
  const status = failed.length === results.length ? 502 : failed.length ? 207 : 201;
  const message = failed.length === 0
    ? `${results.length} file${results.length > 1 ? 's' : ''} uploaded`
    : `${results.length - failed.length} of ${req.files.length} uploaded`;
  res.status(status).json({ success: failed.length === 0, message, data: { results } });
}

export async function createFolder(req, res) {
  const dir = cleanPath(req.body?.path);
  ok(res, await files.createFolder(dir, req.body?.name, req.user._id), 'Folder created', 201);
}

export async function rename(req, res) {
  const p = cleanPath(req.body?.path);
  ok(res, await files.rename(p, req.body?.newName, req.user._id), 'Renamed');
}

export async function remove(req, res) {
  const paths = req.body?.paths;
  if (!Array.isArray(paths) || !paths.length) throw badRequest('paths must be a non-empty array');
  if (paths.length > 200) throw badRequest('Too many items at once');
  const result = await files.moveToTrash(paths.map((p) => cleanPath(p)), req.user._id);
  const status = result.done.length ? (result.failed.length ? 207 : 200) : 502;
  res.status(status).json({
    success: result.failed.length === 0,
    message: `${result.done.length} item${result.done.length === 1 ? '' : 's'} moved to Trash`,
    data: result,
  });
}

/** Returns a short-lived URL the browser can hit directly (img src, iframe, native download). */
export async function link(req, res) {
  const p = cleanPath(req.body?.path);
  const disposition = req.body?.disposition === 'inline' ? 'inline' : 'attachment';
  await files.prepareDownload(p);
  const token = signFileLink(req.user, p, disposition);
  ok(res, { url: `/api/files/download?path=${encodeURIComponent(p)}&token=${token}`, expiresInSeconds: 600 });
}

export async function download(req, res) {
  const p = cleanPath(req.query.path);
  if (req.fileLink && req.fileLink.path !== p) throw new ApiError(403, 'Link does not match this file', 'FORBIDDEN');
  const disposition = req.fileLink?.disposition || (req.query.inline === '1' ? 'inline' : 'attachment');
  const entry = await files.prepareDownload(p);

  // Inline SVG/HTML could run script under our origin; force those to download.
  const mime = mimeOf(entry.name);
  const safeInline = disposition === 'inline' && !/svg|html|xml/.test(mime);
  res.setHeader('Content-Type', mime);
  if (entry.size != null) res.setHeader('Content-Length', entry.size);
  res.setHeader('Content-Disposition', `${safeInline ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(entry.name)}`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // The page CSP is for HTML; on raw file bytes it would block the browser's PDF viewer.
  // SVG/HTML are already forced to download above, so nothing here can run script inline.
  res.removeHeader('Content-Security-Policy');
  res.setHeader('Cache-Control', 'private, no-store');

  files.recordAccess(req.user._id, safeInline ? 'preview' : 'download', entry);
  // Bytes flow ESP32 -> FTP data socket -> this response with no buffering in between.
  try {
    await ftp.downloadFile(p, res);
  } catch (err) {
    if (!res.headersSent) throw err;
    res.destroy(err); // mid-stream failure: abort so the browser marks the download failed
  }
}

const PREVIEW_LIMIT = 2 * 1024 * 1024;
export async function text(req, res) {
  const p = cleanPath(req.query.path);
  const entry = await files.prepareDownload(p);
  const kind = kindOf(entry.name, false);
  if (!['text', 'code', 'spreadsheet'].includes(kind) && !/\.(csv|tsv)$/i.test(entry.name))
    throw badRequest('This file type has no text preview');
  const buf = await ftp.readSmallFile(p, PREVIEW_LIMIT);
  files.recordAccess(req.user._id, 'preview', entry);
  ok(res, { name: entry.name, size: entry.size, content: buf.toString('utf8') });
}

export async function search(req, res) {
  const q = String(req.query.q || '');
  if (q.length > 100) throw badRequest('Search text is too long');
  ok(res, await files.search(q, req.user._id));
}

export async function limits(_req, res) {
  const { env } = await import('../config/env.js');
  ok(res, { maxUploadBytes: env.maxUploadBytes, maxFilesPerUpload: env.maxFilesPerUpload, blockedExtensions: env.blockedExtensions });
}
