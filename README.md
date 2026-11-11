# ESP32 FTP Drive

A personal NAS you can open in a browser. An ESP32-S3 keeps your files on a microSD card. A Node.js
backend talks to the board over FTP. A React app gives you a file manager in the style of Google Drive.

```
Browser (React)  ──HTTPS/REST──▶  Node.js + Express  ──FTP (port 21, PASV 50009)──▶  ESP32-S3 ──SPI──▶ microSD
                                         │            ──HTTP /api/status, /api/storage─▶
                                         └── MongoDB (users, starred, trash records, activity, upload log)
```

Your files are only ever stored on the SD card. MongoDB holds metadata only.

| Folder | What it is |
|---|---|
| `firmware/ESP32_NAS_Server/` | Arduino sketch: Wi-Fi, SD over SPI, FTP server, HTTP status API |
| `firmware/SD_SelfTest/` | Phase 1 sketch that checks wiring and read/write before anything else |
| `backend/` | Express API, FTP gateway (`src/services/ftpService.js`), MongoDB models |
| `frontend/` | React + Vite + Tailwind web app |
| `docs/` | Architecture, wiring, API reference, setup guide, deployment |

## Quick start

Full steps are in [docs/setup-guide.md](docs/setup-guide.md). In short:

```bash
# 1. Firmware: copy and fill in config, flash the board (see setup guide for the SD build flag)
cp firmware/ESP32_NAS_Server/config.example.h firmware/ESP32_NAS_Server/config.h

# 2. Backend
cd backend && cp .env.example .env     # fill in DEVICE_HOST, keys, JWT_SECRET
npm install && npm run check:device     # confirms HTTP + FTP reach the board
npm run dev                             # http://localhost:5050

# 3. Frontend (new terminal)
cd frontend && npm install && npm run dev   # http://localhost:5173
```

Open the web app and create the first account with email and password (it becomes the admin), or
set up Google sign-in first (see the setup guide) and use **Continue with Google**.

## Deploy

Run it on a computer at home (same network as the ESP32) and put a tunnel in front of it for HTTPS:
`docker compose up -d --build`. See [docs/deployment.md](docs/deployment.md).

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Pull requests run CI: backend smoke test, frontend build,
Docker image build and an ESP32-S3 firmware compile. Security issues: [SECURITY.md](SECURITY.md).

## Features

- Upload (multiple files, drag and drop, per-file progress), download, new folder, rename, delete
- Trash with restore, delete forever and empty trash (deleted items move to `/.trash` on the card)
- Starred, Recent (from activity history) and Uploads (history of every upload, including failures)
- Search across the whole card (case-insensitive, matches folders too)
- Preview for images, PDFs, text/code and CSV, plus small MP4/WebM/MP3; larger media is download-only
- Live device status (Wi-Fi, IP, RSSI, SD state, uptime) and real storage numbers from the FAT volume
- Log in with **email + password** (bcrypt-hashed) or **Google** (ID token verified on the backend).
  An email allowlist limits who gets in, and `ADMIN_EMAILS` (Google only) sets who is admin
- Session JWTs, rate limits, path-traversal checks, FAT32-safe name rules

## Known limits (honest list)

- **One FTP session at a time.** SimpleFTPServer serves a single client, so the backend queues every
  FTP operation. A large download blocks other file operations until it finishes. Status polling is
  separate (HTTP) and keeps working.
- **Speed.** Expect roughly 0.5–1.5 MB/s over Wi-Fi with SPI at 20 MHz. A 100 MB file takes minutes.
- **Plain FTP.** SimpleFTPServer has no FTPS. Credentials and data are not encrypted between the
  backend and the board. Keep the ESP32 on a trusted LAN (ideally its own VLAN or guest network)
  and never forward ports 21/50009 on your router.
- **Dates.** FAT timestamps are only real once the ESP32 has synced time over NTP. Files written
  before that show "Unknown" instead of a made-up date.
- **Max file size** is 4 GB − 1 byte (FAT32). The backend default limit is 1 GB (`MAX_UPLOAD_MB`).
- **No video seeking** in preview: the download endpoint streams but does not support byte ranges.

## What has been verified

- Firmware compiles for `esp32:esp32:esp32s3` (core 3.3.12, 16 MB flash, OPI PSRAM) with
  SimpleFTPServer 3.0.4 and ArduinoJson 7.4.3. The SD self-test sketch compiles too.
- The backend and frontend were exercised end to end against a **local stand-in** FTP/HTTP server on a
  laptop: upload, byte-identical download, folders, rename, trash/restore, search, star, auth,
  aborted uploads, 413 on oversize, 503 when the device is offline.
- **Not yet tested on real ESP32 hardware.** Run the checklist in
  [docs/setup-guide.md](docs/setup-guide.md#hardware-test-checklist) once the board is wired up.
