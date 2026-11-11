// Copy this file to config.h and fill in your values.
// config.h is git-ignored so credentials never end up in the repo.
#pragma once

// ---- Wi-Fi ----
#define WIFI_SSID      "your-wifi-name"
#define WIFI_PASSWORD  "your-wifi-password"
#define DEVICE_HOSTNAME "esp32-nas"

// ---- FTP (used only by the Node backend, never by the browser) ----
#define FTP_USER       "nasftp"
#define FTP_PASSWORD   "change-me-ftp-password"
#define FTP_PASV_PORT  50009   // single passive data port used by SimpleFTPServer

// ---- HTTP management API ----
// The backend sends this in the X-Api-Key header. Use a long random string.
#define API_KEY        "change-me-long-random-api-key"
#define HTTP_PORT      80

// ---- microSD (SPI) pins: check these against your board ----
#define SD_CS    10
#define SD_MOSI  11
#define SD_SCK   12
#define SD_MISO  13
#define SD_SPI_HZ 20000000   // drop to 4000000 if you see read errors with long wires

// ---- Time (needed for real file modification dates on FAT32) ----
#define NTP_SERVER  "pool.ntp.org"
#define TZ_INFO     "IST-5:30"   // POSIX TZ string, e.g. "UTC0", "CET-1CEST,M3.5.0,M10.5.0/3"
