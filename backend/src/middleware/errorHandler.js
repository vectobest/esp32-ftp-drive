import multer from 'multer';
import { ApiError } from '../utils/ApiError.js';
import { env } from '../config/env.js';

export function notFoundHandler(req, res) {
  res.status(404).json({ success: false, message: `No route for ${req.method} ${req.path}`, code: 'NOT_FOUND' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let status = 500;
  let message = 'Internal server error';
  let code = 'INTERNAL';

  if (err instanceof ApiError) {
    ({ status, message } = err);
    code = err.code || code;
  } else if (err instanceof multer.MulterError) {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message = err.code === 'LIMIT_FILE_SIZE'
      ? `File is larger than the ${Math.round(env.maxUploadBytes / 1024 / 1024)} MB upload limit`
      : err.message;
    code = err.code;
  } else if (err?.type === 'entity.parse.failed') {
    status = 400; message = 'Malformed JSON body'; code = 'BAD_JSON';
  } else if (err?.name === 'CastError') {
    status = 400; message = 'Invalid id'; code = 'BAD_ID';
  } else if (err?.code === 11000) {
    status = 409; message = 'Already exists'; code = 'DUPLICATE';
  }

  if (status >= 500) console.error(`[error] ${req.method} ${req.originalUrl}:`, err);
  if (res.headersSent) return res.destroy();
  res.status(status).json({ success: false, message, code });
}
