import path from 'node:path';
import { badRequest } from './ApiError.js';

const posix = path.posix;
export const TRASH_DIR = '/.trash';
export const PART_SUFFIX = '.part';

// Characters FAT32 refuses, plus control characters.
const ILLEGAL = /[\\/:*?"<>|\x00-\x1f\x7f]/g;
const RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

/** Clean a single name (file or folder) so it is safe on FAT32. Throws if nothing usable remains. */
export function sanitizeName(raw) {
  if (typeof raw !== 'string') throw badRequest('Name is required');
  let name = raw.normalize('NFC').replace(ILLEGAL, '').trim();
  name = name.replace(/[. ]+$/, ''); // FAT drops trailing dots/spaces silently
  if (!name || name === '.' || name === '..') throw badRequest('Name is empty or invalid');
  if (RESERVED.test(name)) throw badRequest(`"${name}" is a reserved name`);
  if (Buffer.byteLength(name, 'utf8') > 255) throw badRequest('Name is too long (max 255 bytes)');
  if (name.toLowerCase() === '.trash' || name.toLowerCase().endsWith(PART_SUFFIX))
    throw badRequest('That name is reserved by the drive');
  return name;
}

/**
 * Normalise a device-relative path coming from a client. Always absolute, never escapes root,
 * never points into the trash folder unless allowTrash is set.
 */
export function cleanPath(raw, { allowTrash = false } = {}) {
  if (raw === undefined || raw === null || raw === '') return '/';
  if (typeof raw !== 'string') throw badRequest('Path must be a string');
  if (raw.includes('\0')) throw badRequest('Invalid path');
  const segments = raw.replace(/\\/g, '/').split('/');
  if (segments.some((s) => s === '..')) throw badRequest('Path traversal is not allowed');
  let p = posix.normalize('/' + segments.filter(Boolean).join('/'));
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  if (!allowTrash && isInTrash(p)) throw badRequest('Use the Trash endpoints for trashed items');
  return p;
}

export const isInTrash = (p) => p === TRASH_DIR || p.startsWith(TRASH_DIR + '/');
export const joinPath = (dir, name) => posix.join(dir, name);
export const parentOf = (p) => posix.dirname(p);
export const baseName = (p) => posix.basename(p);

/** "report.pdf" -> "report (1).pdf" */
export function withSuffix(name, n) {
  const ext = posix.extname(name);
  const stem = ext && ext !== name ? name.slice(0, -ext.length) : name;
  return `${stem} (${n})${ext && ext !== name ? ext : ''}`;
}

/** Hide internal entries from normal listings. */
export const isHiddenEntry = (dir, name) =>
  (dir === '/' && name.toLowerCase() === '.trash') || name.endsWith(PART_SUFFIX);
