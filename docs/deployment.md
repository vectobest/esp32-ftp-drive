# Deployment (home server + tunnel)

The backend talks to the ESP32 over plain FTP, so it **must run on the same network as the board**.
The recommended setup is a computer at home (your Mac, an old laptop, or a Raspberry Pi 4/5) that
runs the app, plus a tunnel that gives it a public HTTPS address. FTP never leaves your Wi-Fi.

```
Phone / laptop anywhere ──HTTPS──▶ Cloudflare ──tunnel──▶ home computer :5050 ──LAN──▶ ESP32
```

## 1. Configure

```bash
cp backend/.env.example backend/.env    # fill in device, FTP, JWT and Google values
```

## 2a. Run with Docker (recommended: restarts on its own)

```bash
docker compose up -d --build
docker compose logs -f app
```

The app runs on `http://<this-computer>:5050` with its own MongoDB (data in the `mongo-data` volume).
To keep using an existing local MongoDB instead, set `MONGODB_URI=mongodb://host.docker.internal:27017/esp32_ftp_drive`
in the `app` service.

## 2b. Run without Docker

```bash
npm run install:all
npm run build          # builds frontend/dist
npm start              # backend serves the app + API on :5050
```

Keep it running with a process manager, e.g. `npx pm2 start "npm start" --name esp32-drive && npx pm2 save`.

## 3. Public HTTPS with Cloudflare Tunnel

**Quick test (random URL, changes every run):**
```bash
brew install cloudflared
cloudflared tunnel --url http://localhost:5050
```
It prints a `https://<random>.trycloudflare.com` link. Fine for a demo, but because the URL changes,
Google sign-in only works after adding that exact origin in Google Cloud each time.

**Permanent (needs a domain on Cloudflare, free plan):**
1. Cloudflare dashboard → **Zero Trust → Networks → Tunnels → Create a tunnel** (type *Cloudflared*).
2. Name it `esp32-drive` and copy the **tunnel token**.
3. Add a **public hostname**, e.g. `drive.yourdomain.com` → service `http://app:5050` (Docker) or
   `http://localhost:5050` (without Docker).
4. Put the token next to `docker-compose.yml` in a file named `.env` (it is git-ignored):
   ```
   CLOUDFLARE_TUNNEL_TOKEN=eyJh...
   ```
5. `docker compose --profile tunnel up -d`

**No domain?** Tailscale Funnel gives a stable `https://<machine>.<tailnet>.ts.net` URL for free:
`tailscale funnel 5050`.

## 4. After you have the public URL

- Google Cloud → Google Auth Platform → Clients → your web client → **Authorised JavaScript origins**:
  add the exact URL (e.g. `https://drive.yourdomain.com`).
- `backend/.env`: add it to `CORS_ORIGINS` (harmless even though the app is same-origin).
- Keep `ALLOW_REGISTRATION=false` and use `GOOGLE_ALLOWED_EMAILS` so strangers can't create accounts.

## Security checklist for a public URL

- [ ] `JWT_SECRET` is long and random
- [ ] `ALLOW_REGISTRATION=false`, allowlist set
- [ ] Router does **not** forward ports 21, 50009 or 80 to the ESP32
- [ ] The ESP32 has a DHCP reservation, and its IP is in `DEVICE_HOST`
