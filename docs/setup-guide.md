# Setup guide

Follow the phases in order. Each one has a check you can see before moving on.

## Requirements

- Node.js 20 or newer, npm
- MongoDB 6 or newer running locally (`brew services start mongodb-community`) or a MongoDB Atlas URI
- Arduino IDE 2.x **or** arduino-cli, with the **esp32 by Espressif** core 3.x
- Libraries: **SimpleFTPServer** by Renzo Mischianti (3.x), **ArduinoJson** by Benoit Blanchon (7.x)

---

## Phase 1: Hardware check

1. Wire the SD module as shown in [hardware-wiring.md](hardware-wiring.md). Format the card as FAT32.
2. Flash `firmware/SD_SelfTest/SD_SelfTest.ino`. Board settings:
   - Board: **ESP32S3 Dev Module**
   - Flash Size: **16MB**, PSRAM: **OPI PSRAM**
   - USB CDC On Boot: **Enabled** (needed to see serial output over the USB-C port on most DevKits)
3. Open Serial Monitor at 115200. You should see `PASS: write/read OK`.

## Phase 2: Firmware

### 2.1 Point SimpleFTPServer at the SD card (required)

Out of the box, SimpleFTPServer serves the ESP32's internal FFAT partition, not the SD card.
The sketch refuses to compile until you change this:

- **Arduino IDE:** open `Documents/Arduino/libraries/SimpleFTPServer/FtpServerKey.h` and change
  ```c
  #define DEFAULT_STORAGE_TYPE_ESP32 STORAGE_FFAT
  ```
  to
  ```c
  #define DEFAULT_STORAGE_TYPE_ESP32 STORAGE_SD
  ```
  (Library updates overwrite this file, so redo it after updating.)
- **arduino-cli:** no file edit needed. Pass the build flag instead (see below).

### 2.2 Configure

```bash
cp firmware/ESP32_NAS_Server/config.example.h firmware/ESP32_NAS_Server/config.h
```

Fill in Wi-Fi, `FTP_USER`, `FTP_PASSWORD` and `API_KEY` (generate one with
`openssl rand -hex 24`), and set `TZ_INFO` to your time zone. `config.h` is git-ignored.

### 2.3 Build and flash

Arduino IDE: open `ESP32_NAS_Server.ino`, use the same board settings as Phase 1, then Upload.

arduino-cli:

```bash
FQBN="esp32:esp32:esp32s3:FlashSize=16M,PSRAM=opi,PartitionScheme=app3M_fat9M_16MB,CDCOnBoot=cdc"
arduino-cli compile --fqbn "$FQBN" \
  --build-property "compiler.cpp.extra_flags=-DDEFAULT_STORAGE_TYPE_ESP32=5" \
  firmware/ESP32_NAS_Server
arduino-cli upload  --fqbn "$FQBN" -p /dev/cu.usbmodemXXXX firmware/ESP32_NAS_Server
arduino-cli monitor -p /dev/cu.usbmodemXXXX -c baudrate=115200
```

The serial log should show the SD mounted, the Wi-Fi IP, the NTP time and `[FTP] listening on 21`.
**Reserve that IP in your router's DHCP settings** so it doesn't change.

### 2.4 Check from your laptop

```bash
curl -H "X-Api-Key: <API_KEY>" http://<esp32-ip>/api/status
curl -H "X-Api-Key: <API_KEY>" http://<esp32-ip>/api/storage
# FTP: any client works, e.g. FileZilla in passive mode, or:
curl -u nasftp:<FTP_PASSWORD> ftp://<esp32-ip>/                      # list
curl -u nasftp:<FTP_PASSWORD> -T somefile.txt ftp://<esp32-ip>/       # upload
curl -u nasftp:<FTP_PASSWORD> ftp://<esp32-ip>/somefile.txt -o back.txt  # download
```

## Phase 3: Backend

```bash
cd backend
cp .env.example .env
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"   # paste as JWT_SECRET
# set DEVICE_HOST, DEVICE_API_KEY, FTP_USER, FTP_PASSWORD to match config.h
npm install
npm run check:device     # prints HTTP status, storage and an FTP listing of /
npm run dev              # API on http://localhost:5050
```

### Google sign-in (optional, next to email + password)

1. Open https://console.cloud.google.com/ and create (or pick) a project.
2. **APIs & Services → OAuth consent screen**: choose **External**, fill in the app name and your
   email, and add yourself under **Test users**. Only basic scopes are used (email, profile), so
   Google doesn't need to verify the app.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**, with application type
   **Web application**.
4. Under **Authorized JavaScript origins**, add every address you open the app from, e.g.
   `http://localhost:5173`, `http://localhost:5174`. No redirect URIs are needed (popup flow).
5. Copy the **Client ID** (ends in `.apps.googleusercontent.com`) into `backend/.env`:
   ```
   GOOGLE_CLIENT_ID=1234567890-abc.apps.googleusercontent.com
   GOOGLE_ALLOWED_EMAILS=you@gmail.com,family@gmail.com   # who may sign in
   ADMIN_EMAILS=you@gmail.com                              # who is admin
   ```
   Put each Google account under **Audience → Test users** as well while the app is in Testing.
6. Restart the backend. The sign-in page now shows **Sign in with Google**.

Rules: the first account (email or Google) becomes admin, and anyone in `ADMIN_EMAILS` is made admin
when they sign in **with Google**. Google users on `GOOGLE_ALLOWED_EMAILS` may sign in even when
sign-up is closed. Email sign-up needs `ALLOW_REGISTRATION=true` (plus the allowlist, if set), because
typed emails aren't verified. Google-only users can add a password in Settings. The Google popup shows the **App name** from the
Google Cloud project's Branding page, so use a project dedicated to this drive. Google only allows plain `http`
origins for `localhost`. For phone access over the LAN or in production, serve the app over HTTPS
with a real hostname and add that origin.

## Phase 4–5: Frontend and integration

```bash
cd frontend
npm install
npm run dev              # http://localhost:5173, proxies /api to the backend
```

If the backend runs on another port or machine, start it with `API_TARGET=http://host:port npm run dev`.

Open the app and log in (email + password, or Google). Upload a file, take the SD card
out, and check the file is on it from a computer.

### Phone access on the same Wi-Fi

`npm run dev -- --host` and open `http://<laptop-ip>:5173` on the phone.

## Phase 6: Production build

```bash
cd frontend && npm run build          # outputs frontend/dist
```

Serve `frontend/dist` with any static server or reverse proxy (Caddy, nginx), and proxy `/api` to the
backend. Put HTTPS on the proxy. Set `NODE_ENV=production` and `CORS_ORIGINS` to your real origin.
Keep the backend on the same LAN as the ESP32. If you need access from outside your home, use a VPN
such as Tailscale or WireGuard, and never port-forward FTP.

---

## Hardware test checklist

Tick these off on the real board. None of them have been run on hardware yet.

| # | Test | How | Expected |
|---|---|---|---|
| 1 | Wi-Fi connects | Serial log after reset | `[WiFi] connected, IP …` |
| 2 | SD initialises | Serial log | `[SD] mounted SDHC, 30xxx MB` |
| 3 | FTP login | `curl -u user:pass ftp://ip/` | Directory listing |
| 4 | FTP upload | `curl -T file ftp://ip/` | File on the card |
| 5 | FTP download | `curl ftp://ip/file -o x; cmp file x` | No difference |
| 6 | Folder create | New Folder in the UI | Folder on the card |
| 7 | Rename | Rename in the UI | Name changed on the card |
| 8 | Delete | Delete in the UI, then Empty trash | Gone from `/.trash` on the card |
| 9 | Storage numbers | Device page vs. computer's "Get info" on the card | Match within FAT cluster rounding |
| 10 | Real status | Unplug the ESP32 | Pill turns red within ~15 s, actions disabled |
| 11 | Upload lands on SD | Upload in the UI, then read the card in a PC | Same bytes (`shasum`) |
| 12 | Download matches | Download in the UI | `shasum` matches the original |
| 13 | Disconnect error | Power off during browsing | "Drive is offline" message, no stale storage |
| 14a | Not allowed | Sign in with a Google account not on the allowlist | "not allowed to use this drive" |
| 14 | Unauthorised | `curl http://backend:5050/api/files` | 401 |
| 15 | Interrupted upload | Start a large upload, unplug the ESP32 mid-way | Upload marked failed; after reboot no file (or only a hidden `.part`) |
| 16 | ESP32 restart | Reset the board while the app is open | Reconnects on its own; next action works |
| 17 | Two users | Two browsers doing uploads at once | Both finish (queued), no corruption |

## Troubleshooting

| Symptom | Fix |
|---|---|
| `#error SimpleFTPServer is not built for the SD library` | Do step 2.1 |
| `SD mount failed` | Check wiring and FAT32 format, lower `SD_SPI_HZ`, check VCC (see wiring doc) |
| Backend: `ESP32 rejected the FTP login` | `FTP_USER`/`FTP_PASSWORD` in `.env` don't match `config.h` |
| Backend: `ESP32 rejected the API key` | `DEVICE_API_KEY` doesn't match `API_KEY` |
| Listing hangs or "transfer strategies" error | Firewall blocking passive port 50009 from the backend machine to the ESP32 |
| Dates show "Unknown" | The board hasn't synced NTP yet (needs internet). Files written before that keep a 1980 stamp |
| "Google sign-in isn't set up" on the login page | `GOOGLE_CLIENT_ID` empty in `backend/.env`, or backend not restarted |
| "x@gmail.com is not allowed to use this drive" | Add the email to `GOOGLE_ALLOWED_EMAILS` (and to Test users in Google Cloud), restart the backend |
| Popup says "Continue to <other app>" | The client belongs to another Google Cloud project; its Branding name is shown |
| Google popup: "origin is not allowed" / error 400 | Add the exact address bar origin (with port) to Authorized JavaScript origins; changes take a few minutes |
| Port already in use | Set `PORT` in `backend/.env`; run Vite with `--port` and `API_TARGET` |
