# ESP32 FTP Drive: backend + built frontend in one image.
# The container must run on the same LAN as the ESP32 (it reaches the board over FTP/HTTP).

# ---- build the React app ----
FROM node:22-alpine AS web
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---- runtime ----
FROM node:22-alpine
ENV NODE_ENV=production \
    PORT=5050 \
    FRONTEND_DIST=/app/frontend/dist
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY backend/src ./src
COPY --from=web /app/frontend/dist /app/frontend/dist
USER node
EXPOSE 5050
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:5050/api/health >/dev/null || exit 1
CMD ["node", "src/server.js"]
