// Mirrors backend/src/utils/pathUtils.js sanitizeName() so users get instant feedback.
export function validateName(raw) {
  const name = (raw || '').trim();
  if (!name) return 'Enter a name';
  if (/[\\/:*?"<>|\x00-\x1f]/.test(name)) return 'Names cannot contain \\ / : * ? " < > |';
  if (name === '.' || name === '..') return 'That name is not allowed';
  if (/[. ]$/.test(name)) return 'Names cannot end with a dot or space';
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(name)) return 'That is a reserved name on FAT32';
  if (name.toLowerCase() === '.trash' || name.toLowerCase().endsWith('.part')) return 'That name is reserved by the drive';
  if (new TextEncoder().encode(name).length > 255) return 'Name is too long';
  return null;
}
