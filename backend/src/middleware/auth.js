import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';

export const signSession = (user) =>
  jwt.sign({ sub: String(user._id), v: user.tokenVersion, typ: 'session' }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

/** Short-lived token embedded in download/preview URLs so <img>, <iframe> and native downloads work. */
export const signFileLink = (user, path, disposition) =>
  jwt.sign({ sub: String(user._id), v: user.tokenVersion, typ: 'file', path, disposition }, env.jwtSecret, { expiresIn: '10m' });

async function userFromToken(token, typ) {
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new ApiError(401, 'Session expired or invalid, please sign in again', 'UNAUTHORIZED');
  }
  if (payload.typ !== typ) throw new ApiError(401, 'Wrong token type', 'UNAUTHORIZED');
  const user = await User.findById(payload.sub);
  if (!user || user.tokenVersion !== payload.v) throw new ApiError(401, 'Session is no longer valid', 'UNAUTHORIZED');
  return { user, payload };
}

export async function requireAuth(req, _res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return next(new ApiError(401, 'Sign in required', 'UNAUTHORIZED'));
  const { user } = await userFromToken(token, 'session');
  req.user = user;
  next();
}

/** Accepts either a session header or a ?token= file link bound to exactly this path. */
export async function requireFileAccess(req, res, next) {
  if (req.query.token) {
    const { user, payload } = await userFromToken(String(req.query.token), 'file');
    req.user = user;
    req.fileLink = payload;
    return next();
  }
  return requireAuth(req, res, next);
}

export function requireAdmin(req, _res, next) {
  if (req.user?.role !== 'admin') return next(new ApiError(403, 'Admin only', 'FORBIDDEN'));
  next();
}
