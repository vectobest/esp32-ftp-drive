import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { loadTarget, getTarget } from './services/deviceTarget.js';
import { disconnectFromNAS } from './services/ftpService.js';

async function main() {
  await connectDB();
  await loadTarget();
  if (!env.googleClientId) console.warn('[auth] GOOGLE_CLIENT_ID is not set: nobody can sign in until it is');
  const app = createApp();
  const server = app.listen(env.port, () => {
    const t = getTarget();
    console.log(`[api] listening on http://localhost:${env.port}`);
    console.log(`[api] ESP32 target: ${t.host || '(not set)'}  http:${t.httpPort}  ftp:${t.ftpPort}`);
  });
  // Large transfers: do not let Node kill long uploads/downloads.
  server.requestTimeout = 0;
  server.headersTimeout = 65000;

  const shutdown = () => {
    console.log('[api] shutting down');
    disconnectFromNAS();
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 5000).unref();
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((err) => {
  console.error('[api] failed to start:', err.message);
  process.exit(1);
});
