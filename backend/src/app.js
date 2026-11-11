import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { apiLimiter } from './middleware/rateLimits.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const here = path.dirname(fileURLToPath(import.meta.url));
// Built React app. In production the backend serves it, so the whole drive is one origin.
const DIST = path.resolve(process.env.FRONTEND_DIST || path.join(here, '../../frontend/dist'));

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  // Behind a tunnel or reverse proxy, trust X-Forwarded-For from local/private hops only,
  // so rate limits see the real client IP.
  app.set('trust proxy', env.trustProxy);

  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'default-src': ["'self'"],
          // Google Identity Services (sign-in button) — see developers.google.com/identity/gsi/web/guides/get-google-api-clientid#cross_origin_opener_policy
          'script-src': ["'self'", 'https://accounts.google.com/gsi/client'],
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://accounts.google.com/gsi/style'],
          'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
          'img-src': ["'self'", 'data:', 'blob:', 'https://*.googleusercontent.com'],
          'media-src': ["'self'", 'blob:', 'https://designerstephen.github.io'],
          'frame-src': ["'self'", 'https://accounts.google.com/gsi/'],
          'connect-src': ["'self'", 'https://accounts.google.com/gsi/'],
          // Allow plain-http use on the LAN (http://<mac-ip>:5050) as well as HTTPS via the tunnel.
          'upgrade-insecure-requests': null,
        },
      },
      // The Google sign-in popup needs to talk back to this window.
      crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
      crossOriginResourcePolicy: { policy: 'same-site' },
      crossOriginEmbedderPolicy: false,
    })
  );
  app.use(cors({ origin: (origin, cb) => cb(null, !origin || env.corsOrigins.includes(origin)), credentials: false }));
  app.use(express.json({ limit: '100kb' }));
  if (env.nodeEnv !== 'test') {
    app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev', {
      skip: (req) => req.path === '/api/device/status' || !req.path.startsWith('/api'),
    }));
  }

  app.get('/api/health', (_req, res) => res.json({ success: true, message: 'ok' }));
  app.use('/api', apiLimiter, routes);
  app.use('/api', notFoundHandler);

  if (fs.existsSync(path.join(DIST, 'index.html'))) {
    // Hashed assets can be cached for a long time; index.html must always be fresh.
    app.use(express.static(DIST, {
      index: false,
      setHeaders: (res, file) => {
        res.setHeader('Cache-Control', file.includes(`${path.sep}assets${path.sep}`) ? 'public, max-age=31536000, immutable' : 'no-cache');
      },
    }));
    // Client-side routes (/drive, /login, ...) all load the SPA.
    app.get(/^\/(?!api\/|assets\/).*/, (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(DIST, 'index.html'));
    });
    console.log(`[web] serving frontend from ${DIST}`);
  } else if (env.nodeEnv === 'production') {
    console.warn(`[web] ${DIST} not found. Run "npm run build" in the repo root to build the frontend.`);
  }

  app.use(notFoundHandler);
  app.use(errorHandler);
  return app;
}
