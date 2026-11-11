import 'dotenv/config';

function required(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`Missing required environment variable ${name}. See backend/.env.example`);
    process.exit(1);
  }
  return v;
}

const num = (name, fallback) => {
  const v = Number(process.env[name]);
  return Number.isFinite(v) && v > 0 ? v : fallback;
};

export const env = {
  port: num('PORT', 5050),
  nodeEnv: process.env.NODE_ENV || 'development',
  mongoUri: required('MONGODB_URI'),
  jwtSecret: required('JWT_SECRET'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  allowRegistration: process.env.ALLOW_REGISTRATION === 'true',
  // Which proxy hops may set X-Forwarded-For (tunnel/reverse proxy on this machine or Docker network).
  trustProxy: process.env.TRUST_PROXY || 'loopback, linklocal, uniquelocal',

  // Google sign-in is the only login method. Client ID from Google Cloud Console ->
  // Google Auth Platform -> Clients -> Web application.
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  // Google accounts that are always admin (promoted on their next sign-in).
  adminEmails: (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),
  // Optional allowlist. When set, only these Google accounts may sign in, and they may create an
  // account even when ALLOW_REGISTRATION=false (the list acts as an invitation).
  googleAllowedEmails: (process.env.GOOGLE_ALLOWED_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean),

  // ESP32 device. Host/ports can be overridden from the Settings page (stored in MongoDB).
  deviceHost: process.env.DEVICE_HOST || '',
  deviceHttpPort: num('DEVICE_HTTP_PORT', 80),
  deviceFtpPort: num('DEVICE_FTP_PORT', 21),
  deviceApiKey: required('DEVICE_API_KEY'),
  ftpUser: required('FTP_USER'),
  ftpPassword: required('FTP_PASSWORD'),
  ftpTimeoutMs: num('FTP_TIMEOUT_MS', 15000),
  ftpIdleCloseMs: num('FTP_IDLE_CLOSE_MS', 20000),
  deviceHttpTimeoutMs: num('DEVICE_HTTP_TIMEOUT_MS', 4000),

  // FAT32 cannot hold a single file >= 4 GiB, so never allow more than that.
  maxUploadBytes: Math.min(num('MAX_UPLOAD_MB', 1024) * 1024 * 1024, 4 * 1024 ** 3 - 1),
  maxFilesPerUpload: num('MAX_FILES_PER_UPLOAD', 20),
  blockedExtensions: (process.env.BLOCKED_EXTENSIONS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase().replace(/^\./, ''))
    .filter(Boolean),
};
