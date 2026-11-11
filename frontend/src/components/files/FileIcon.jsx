import { Folder, FileText, FileImage, FileSpreadsheet, FileVideo, FileArchive, FileCode, File, FileAudio, FileType } from 'lucide-react';

const MAP = {
  folder: { icon: Folder, color: '#e0a100', fill: true },
  pdf: { icon: FileText, color: '#d93025' },
  image: { icon: FileImage, color: '#1a73e8' },
  spreadsheet: { icon: FileSpreadsheet, color: '#188038' },
  video: { icon: FileVideo, color: '#8430ce' },
  audio: { icon: FileAudio, color: '#e8710a' },
  archive: { icon: FileArchive, color: '#795548' },
  code: { icon: FileCode, color: '#00796b' },
  text: { icon: FileType, color: '#5f6368' },
  document: { icon: FileText, color: '#1967d2' },
  file: { icon: File, color: '#80868b' },
};

export default function FileIcon({ kind, size = 20 }) {
  const { icon: Icon, color, fill } = MAP[kind] || MAP.file;
  return <Icon size={size} color={color} fill={fill ? color : 'none'} strokeWidth={fill ? 1.4 : 1.9} className="shrink-0" aria-hidden />;
}
