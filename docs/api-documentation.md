# REST API

Base URL: `http://<backend>:5050/api`. All responses look like:

```json
{ "success": true, "message": "File uploaded successfully", "data": { } }
{ "success": false, "message": "The ESP32 drive is not reachable", "code": "DEVICE_UNAVAILABLE" }
```

Auth: `Authorization: Bearer <JWT>` on every route except `auth/config`, `auth/register`, `auth/login`,
`auth/google`, and `files/download` when a signed `token` query param is used.

Common status codes: `400` bad input or path traversal, `401` not signed in, `403` forbidden,
`404` not on the device, `409` name clash, `413` too large, `429` rate limited, `502` FTP/device error,
`503` device offline, `507` SD card full. Multi-item operations return `207` on partial success.

## Auth

| Method | Path | Body | Notes |
|---|---|---|---|
| GET | `/auth/config` | – | `{ googleClientId, firstUser, signupOpen }` for the log-in page |
| POST | `/auth/register` | `{ name, email, password }` | Email sign-up. 403 unless first account or `ALLOW_REGISTRATION=true` (and on the allowlist, if one is set) |
| POST | `/auth/login` | `{ email, password }` | → `{ token, user }`. Same 401 message for unknown email and wrong password |
| POST | `/auth/google` | `{ credential }` | Google ID token, verified server-side → `{ token, user }` |
| GET | `/auth/me` | – | |
| POST | `/auth/logout` | – | Invalidates **all** of the user's tokens |
| PATCH | `/auth/me` | `{ name }` | |
| POST | `/auth/password` | `{ currentPassword?, newPassword }` | Change password, or set a first one on a Google-only account. Returns a new token |

Rules: the first account ever created is admin. Typed emails are not verified, so email sign-up is
stricter than Google: it needs `ALLOW_REGISTRATION=true`, and `ADMIN_EMAILS` only applies to Google
sign-in. Google users on `GOOGLE_ALLOWED_EMAILS` can create an account even when sign-up is closed.
Google sign-in with the email of an existing account links the two.

## Device

| Method | Path | Notes |
|---|---|---|
| GET | `/device/status` | Always 200. `data.connected` true/false, plus Wi-Fi, SD, FTP, uptime |
| GET | `/device/storage` | `{ totalBytes, usedBytes, freeBytes, usedPercent, cardType }`, 503 if offline |
| GET | `/device/info` | Chip, flash, PSRAM, firmware version, SD pins |
| GET | `/device/config` | Current host/ports |
| PATCH | `/device/config` | Admin only. `{ label?, host?, httpPort?, ftpPort? }` |

## Files

| Method | Path | Params / body | Notes |
|---|---|---|---|
| GET | `/files` | `?path=/` | `{ path, items: [{ name, path, isDirectory, size, modifiedAt, kind, starred }] }` |
| GET | `/files/details` | `?path=` | One entry |
| GET | `/files/search` | `?q=` | `{ results, indexedAt, indexedCount, truncated }` |
| GET | `/files/limits` | – | `{ maxUploadBytes, maxFilesPerUpload, blockedExtensions }` |
| POST | `/files/upload` | multipart: `path`, `files` (one or more) | 201 / 207 / 502 with per-file `results` |
| POST | `/files/link` | `{ path, disposition: "attachment"\|"inline" }` | → `{ url }` valid for 10 minutes |
| GET | `/files/download` | `?path=&token=` | Streams the file |
| GET | `/files/text` | `?path=` | Text/CSV content, files of 2 MB or less |
| POST | `/files/folder` | `{ path, name }` | FTP `MKD` |
| PATCH | `/files/rename` | `{ path, newName }` | FTP `RNFR/RNTO`; starred/activity paths follow |
| DELETE | `/files` | `{ paths: [] }` | Moves to Trash |

## Library

| Method | Path | Notes |
|---|---|---|
| GET | `/recent` | Latest action per path for this user (up to 60) |
| GET | `/uploads` | `?limit=100`. Completed and failed uploads |
| GET | `/starred` | |
| POST | `/starred` | `{ path }` |
| DELETE | `/starred/:id` | Or `/starred/by-path?path=` |
| GET | `/trash` | Cleans out records whose file is no longer on the card |
| POST | `/trash/restore` | `{ ids: [] }` |
| DELETE | `/trash/:id` | Delete forever |
| DELETE | `/trash` | Empty trash |

## ESP32 management API (backend → board only)

All require `X-Api-Key: <API_KEY from config.h>`.

| Path | Returns |
|---|---|
| `GET /api/status` | `online, uptimeSeconds, freeHeap, timeSynced, wifi{connected,ssid,ip,rssi,mac,reconnects}, sd{ready,cardType,remounts}, ftp{running,port,passivePort,state}` |
| `GET /api/storage` | `totalBytes, usedBytes, freeBytes, cardSizeBytes, cardType, fileSystem` (503 if no card) |
| `GET /api/device/info` | `firmwareVersion, chipModel, chipRevision, cpuCores, cpuFreqMHz, flashSizeBytes, psramSizeBytes, freePsramBytes, sdkVersion, sdPins` |
