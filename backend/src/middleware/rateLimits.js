import rateLimit from 'express-rate-limit';

const json = (message) => ({ success: false, message, code: 'RATE_LIMITED' });

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000, limit: 600, standardHeaders: 'draft-7', legacyHeaders: false,
  message: json('Too many requests, slow down'),
});

export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-7', legacyHeaders: false,
  message: json('Too many sign-in attempts, try again in 15 minutes'),
});
