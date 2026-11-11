import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import multer from 'multer';
import { env } from '../config/env.js';
import { extOf } from '../utils/fileTypes.js';
import { badRequest } from '../utils/ApiError.js';

// Files are staged on the server's disk only until they have been pushed to the ESP32,
// then deleted (see fileService.upload). Nothing is kept here.
export const STAGING_DIR = path.join(os.tmpdir(), 'esp32-ftp-drive-staging');
fs.mkdirSync(STAGING_DIR, { recursive: true });

export const uploadMiddleware = multer({
  storage: multer.diskStorage({
    destination: STAGING_DIR,
    filename: (_req, _file, cb) => cb(null, crypto.randomUUID()),
  }),
  limits: { fileSize: env.maxUploadBytes, files: env.maxFilesPerUpload },
  fileFilter: (_req, file, cb) => {
    if (env.blockedExtensions.includes(extOf(file.originalname)))
      return cb(badRequest(`.${extOf(file.originalname)} files are not allowed`));
    cb(null, true);
  },
}).array('files', env.maxFilesPerUpload);
