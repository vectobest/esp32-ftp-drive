import path from 'node:path';

const groups = {
  image: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'svg', 'heic', 'ico'],
  pdf: ['pdf'],
  spreadsheet: ['csv', 'xls', 'xlsx', 'ods', 'tsv'],
  video: ['mp4', 'mov', 'mkv', 'avi', 'webm', 'm4v'],
  audio: ['mp3', 'wav', 'flac', 'aac', 'ogg', 'm4a'],
  archive: ['zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2'],
  code: ['js', 'jsx', 'ts', 'tsx', 'py', 'c', 'cpp', 'h', 'hpp', 'ino', 'java', 'go', 'rs', 'html', 'css', 'json', 'xml', 'yml', 'yaml', 'sh', 'sql'],
  text: ['txt', 'md', 'log', 'ini', 'cfg', 'conf'],
  document: ['doc', 'docx', 'odt', 'rtf', 'ppt', 'pptx', 'odp'],
};

const mime = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp',
  bmp: 'image/bmp', svg: 'image/svg+xml', ico: 'image/x-icon', pdf: 'application/pdf',
  csv: 'text/csv', tsv: 'text/tab-separated-values', txt: 'text/plain', md: 'text/markdown',
  log: 'text/plain', json: 'application/json', xml: 'application/xml', html: 'text/plain',
  mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime', mp3: 'audio/mpeg', wav: 'audio/wav',
  zip: 'application/zip', gz: 'application/gzip',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

export const extOf = (name) => path.extname(name).slice(1).toLowerCase();

export function kindOf(name, isDirectory) {
  if (isDirectory) return 'folder';
  const ext = extOf(name);
  for (const [kind, exts] of Object.entries(groups)) if (exts.includes(ext)) return kind;
  return 'file';
}

export const mimeOf = (name) => mime[extOf(name)] || 'application/octet-stream';
