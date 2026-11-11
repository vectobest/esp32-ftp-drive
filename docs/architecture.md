# Architecture

## Components

1. **ESP32-S3 firmware** (`firmware/ESP32_NAS_Server`)
   - Mounts the SD card over SPI and keeps watching it (re-mounts if the card is removed and re-inserted).
   - Runs **SimpleFTPServer** on port 21 with one passive data port (50009), rooted at the SD card.
   - Runs a small HTTP server on port 80: `/api/status`, `/api/storage`, `/api/device/info`.
     Every request needs the `X-Api-Key` header.
   - Syncs time over NTP so FAT timestamps are real.

2. **Backend** (`backend/`), Node.js + Express 5
   - `services/ftpService.js`: the only module that speaks FTP. It keeps one `basic-ftp` client and a
     FIFO queue, because the ESP32 accepts one FTP session at a time. It reconnects on demand, retries
     idempotent reads once after a dropped socket, and closes the session after 20 s idle.
   - `services/deviceService.js`: HTTP client for the board's management API, with a 3 s cache.
   - `services/fileService.js`: drive logic (naming rules, uploads, trash, metadata updates, search index).
   - MongoDB models: `User`, `Starred`, `TrashItem`, `Activity`, `Upload`, `DeviceConfig`.

3. **Frontend** (`frontend/`), React 19 + Vite + Tailwind 4
   - Talks **only** to the backend at `/api`. It never sees FTP credentials or the device API key.

## State in the frontend

```
BrowserRouter
└─ ToastProvider
   └─ AuthProvider          user, login/register/logout
      └─ DeviceProvider     polls /device/status every 10 s while the tab is visible; storage numbers
         └─ FileProvider    current folder, listing, selection, sort, invalidate()
            └─ UploadProvider   upload queue (one file at a time), progress phases
               └─ Routes
                  └─ FileActionsProvider (rename / trash / preview / details modals, shared by all pages)
                     └─ AppLayout (Sidebar + Topbar + page)
```

Every successful write calls `invalidate()`, which reloads the folder listing and the storage numbers.
It also bumps `version`, so the Starred, Recent and Search pages refetch.

## Key flows

**Upload**: browser → `POST /api/files/upload` (multipart, one file per request) → multer stages the
file in the OS temp dir → FTP `STOR /dir/name.part` → backend checks the remote size matches →
`RNFR/RNTO` to the final name → log in `Upload` + `Activity` → delete the staged file. If anything
fails, the `.part` file is removed. `.part` files are hidden from listings, so an interrupted upload
never looks like a complete file.

**Download / preview**: browser asks `POST /api/files/link` for a signed URL that lasts 10 minutes and
works for one file only. It then opens `GET /api/files/download?path=…&token=…` directly (anchor click,
`<img>`, `<iframe>`, `<video>`). The backend pipes FTP `RETR` straight into the HTTP response, so
neither Node nor the browser holds the whole file in memory.

**Delete**: FTP `RNFR/RNTO` into `/.trash/<timestamp>_<id>_<name>` plus a `TrashItem` record with the
original path. Restore renames it back (and recreates missing parent folders, or picks a free name
if the original is taken). Delete forever runs `DELE` / recursive `RMD`.

**Search**: the backend walks the card over FTP into an in-memory index (capped at 50,000 entries,
`/.trash` excluded). The index is rebuilt when a search arrives and the index is over 5 minutes old or
a write has made it stale. Listings you browse are merged in as you go.

**Device status**: `DeviceContext` → `GET /api/device/status` → backend → `GET http://ESP32/api/status`.
If the board doesn't answer within 4 s, the UI shows it as offline, disables file actions and shows
"Storage information unavailable" instead of old numbers.
