# Security policy

## Reporting a problem

Please **don't open a public issue** for security problems. Use GitHub's
**Security → Report a vulnerability** (private advisory) on this repository instead.

## What's in scope

- Authentication and session handling (`backend/src/middleware/auth.js`, `controllers/authController.js`)
- Path handling and traversal (`backend/src/utils/pathUtils.js`)
- Anything that could expose files, FTP credentials or the device API key

## Known design limits

- Plain FTP between the backend and the ESP32 is **not encrypted** (SimpleFTPServer has no FTPS).
  Keep the board on a trusted LAN and never forward ports 21 or 50009.
- Email sign-up does not verify email ownership, which is why it is closed by default and never grants admin.
