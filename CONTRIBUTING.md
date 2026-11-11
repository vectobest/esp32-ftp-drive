# Contributing

Thanks for helping. This project has three parts that must stay separate:
`firmware/` (ESP32-S3, C++), `backend/` (Node/Express), `frontend/` (React/Vite).

## Set up

```bash
git clone <repo-url> && cd esp32-ftp-drive
npm run install:all
cp backend/.env.example backend/.env          # fill in values (see docs/setup-guide.md)
cp firmware/ESP32_NAS_Server/config.example.h firmware/ESP32_NAS_Server/config.h
npm run dev:backend    # terminal 1, http://localhost:5050
npm run dev:frontend   # terminal 2, http://localhost:5173
```

You can work on the backend and frontend without a board: the UI shows the drive as offline and
every file action reports that clearly. Never fake success to make something "work" offline.

## Workflow

1. Open or pick an issue, and say you're on it.
2. Branch from `main`: `feature/short-name`, `fix/short-name` or `docs/short-name`.
3. Keep commits small and focused. Message style: `backend: queue FTP retries`, `ui: fix table on phones`.
4. Open a pull request. Fill in the template, including **how you tested**.
5. CI must pass (backend smoke test, frontend build, Docker build, firmware compile).
6. One approving review is required before merging. `main` is protected; nobody pushes to it directly.

## Rules

- **No secrets in git.** `backend/.env` and `firmware/**/config.h` are ignored; keep it that way.
  If you commit a secret by mistake, tell the maintainer straight away so it can be rotated.
- **Be honest about hardware testing.** Only tick "tested on real hardware" if you did.
- **Don't invent library functions.** Check the installed library source (SimpleFTPServer, basic-ftp)
  before using an API.
- **Plain FTP stays on the LAN.** Don't add anything that exposes ports 21/50009 to the internet.
- UI changes: match the existing style (Instrument Serif headings, Inter body, navy text, black pills)
  and attach desktop + phone screenshots.

## Useful commands

| Command | What it does |
|---|---|
| `npm run check` | Backend syntax check + frontend production build |
| `npm run build` | Build the frontend into `frontend/dist` |
| `npm start` | Production mode: backend serves the built frontend on port 5050 |
| `npm run check:device` | Test HTTP + FTP connection to the board from `backend/.env` |
