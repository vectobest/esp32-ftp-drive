/*
  ESP32 FTP Drive — NAS firmware for ESP32-S3 (N16R8) + microSD over SPI.

  What it does
    - Connects to Wi-Fi and reconnects on its own if the link drops.
    - Mounts a FAT32 microSD card over SPI (re-mounts if the card goes away).
    - Runs an FTP server (SimpleFTPServer) rooted at the SD card. All file traffic
      (list / upload / download / mkdir / rename / delete) goes through FTP.
    - Runs a small HTTP management API for status and storage numbers:
        GET /api/status        Wi-Fi, SD, uptime, heap
        GET /api/storage       total / used / free bytes from the FAT volume
        GET /api/device/info   chip, flash, PSRAM, firmware version
      Every request must carry  X-Api-Key: <API_KEY>.
    - Syncs the clock over NTP so files written to the card get real timestamps.

  Library requirements (see docs/setup-guide.md)
    - Arduino-ESP32 core 3.x
    - SimpleFTPServer 3.x (Renzo Mischianti). Its ESP32 default storage is FFAT; it MUST be
      built with DEFAULT_STORAGE_TYPE_ESP32 = STORAGE_SD (5). Either edit FtpServerKey.h
      or pass -DDEFAULT_STORAGE_TYPE_ESP32=5 as a build flag (see docs/setup-guide.md).
      The library serves one FTP client at a time and uses a single passive data port.
    - ArduinoJson 7.x
*/

#include <WiFi.h>
#include <WebServer.h>
#include <SPI.h>
#include <SD.h>
#include <time.h>
#include <ArduinoJson.h>
#include <SimpleFTPServer.h>

#include "config.h"

#if !defined(STORAGE_TYPE) || STORAGE_TYPE != STORAGE_SD
#error "SimpleFTPServer is not built for the SD library. Set DEFAULT_STORAGE_TYPE_ESP32 to STORAGE_SD (see docs/setup-guide.md)"
#endif

#define FIRMWARE_VERSION "1.0.0"

SPIClass sdSPI(FSPI);
FtpServer ftpSrv(21, FTP_PASV_PORT);  // control port 21, one passive data port
WebServer http(HTTP_PORT);

bool sdReady = false;
bool ftpStarted = false;
bool timeSynced = false;
uint32_t wifiReconnects = 0;
uint32_t sdRemounts = 0;
unsigned long lastWifiCheck = 0;
unsigned long lastSdCheck = 0;
unsigned long lastFtpActivity = 0;
String ftpState = "idle";

// ---------------------------------------------------------------- SD card

const char *cardTypeName(uint8_t t) {
  switch (t) {
    case CARD_MMC:  return "MMC";
    case CARD_SD:   return "SDSC";
    case CARD_SDHC: return "SDHC";
    case CARD_NONE: return "NONE";
    default:        return "UNKNOWN";
  }
}

bool mountSD() {
  SD.end();
  sdSPI.end();
  sdSPI.begin(SD_SCK, SD_MISO, SD_MOSI, SD_CS);
  if (!SD.begin(SD_CS, sdSPI, SD_SPI_HZ, "/sd", 5)) {
    Serial.println("[SD] mount failed - check wiring, card format (FAT32) and CS pin");
    return false;
  }
  if (SD.cardType() == CARD_NONE) {
    Serial.println("[SD] no card detected");
    SD.end();
    return false;
  }
  // The backend keeps deleted items here; make sure it exists.
  if (!SD.exists("/.trash")) SD.mkdir("/.trash");
  Serial.printf("[SD] mounted %s, %llu MB\n", cardTypeName(SD.cardType()),
                SD.cardSize() / (1024ULL * 1024ULL));
  return true;
}

// A cheap health probe: opening the root directory fails once the card is gone.
bool sdAlive() {
  File root = SD.open("/");
  if (!root) return false;
  bool ok = root.isDirectory();
  root.close();
  return ok;
}

// ---------------------------------------------------------------- Wi-Fi

void connectWiFi() {
  WiFi.mode(WIFI_STA);
  WiFi.setHostname(DEVICE_HOSTNAME);
  WiFi.setAutoReconnect(true);
  WiFi.setSleep(false);  // modem sleep hurts FTP throughput a lot
  WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
  Serial.printf("[WiFi] connecting to %s", WIFI_SSID);
  unsigned long start = millis();
  while (WiFi.status() != WL_CONNECTED && millis() - start < 20000) {
    delay(500);
    Serial.print('.');
  }
  Serial.println();
  if (WiFi.status() == WL_CONNECTED) {
    Serial.printf("[WiFi] connected, IP %s, RSSI %d dBm\n",
                  WiFi.localIP().toString().c_str(), WiFi.RSSI());
  } else {
    Serial.println("[WiFi] not connected yet, will keep retrying in loop()");
  }
}

void syncTime() {
  configTzTime(TZ_INFO, NTP_SERVER);
  struct tm tmNow;
  if (getLocalTime(&tmNow, 8000)) {
    timeSynced = true;
    Serial.printf("[NTP] time %04d-%02d-%02d %02d:%02d\n", tmNow.tm_year + 1900,
                  tmNow.tm_mon + 1, tmNow.tm_mday, tmNow.tm_hour, tmNow.tm_min);
  } else {
    Serial.println("[NTP] sync failed; new files will carry a 1980 date until it succeeds");
  }
}

// ---------------------------------------------------------------- FTP

void ftpCallback(FtpOperation op, uint32_t, uint32_t) {
  lastFtpActivity = millis();
  switch (op) {
    case FTP_CONNECT:    ftpState = "client-connected"; break;
    case FTP_DISCONNECT: ftpState = "idle"; break;
    case FTP_FREE_SPACE_CHANGE: break;
    default: break;
  }
}

void ftpTransferCallback(FtpTransferOperation op, const char *name, uint32_t) {
  lastFtpActivity = millis();
  switch (op) {
    case FTP_UPLOAD_START:   ftpState = "receiving"; break;
    case FTP_DOWNLOAD_START: ftpState = "sending"; break;
    case FTP_TRANSFER_STOP:  ftpState = "client-connected"; break;
    case FTP_TRANSFER_ERROR:
      ftpState = "client-connected";
      Serial.printf("[FTP] transfer error on %s\n", name);
      break;
    default: break;
  }
}

void startFTP() {
  ftpSrv.setCallback(ftpCallback);
  ftpSrv.setTransferCallback(ftpTransferCallback);
  ftpSrv.begin(FTP_USER, FTP_PASSWORD);
  ftpStarted = true;
  Serial.printf("[FTP] listening on 21, passive data port %d\n", FTP_PASV_PORT);
}

// ---------------------------------------------------------------- HTTP API

bool authorized() {
  if (http.header("X-Api-Key") == API_KEY) return true;
  http.send(401, "application/json", "{\"success\":false,\"message\":\"Invalid API key\"}");
  return false;
}

void sendJson(JsonDocument &doc, int code = 200) {
  String out;
  serializeJson(doc, out);
  http.send(code, "application/json", out);
}

void handleStatus() {
  if (!authorized()) return;
  JsonDocument doc;
  doc["success"] = true;
  JsonObject d = doc["data"].to<JsonObject>();
  d["online"] = true;
  d["uptimeSeconds"] = (uint32_t)(millis() / 1000);
  d["freeHeap"] = ESP.getFreeHeap();
  d["timeSynced"] = timeSynced;
  d["epoch"] = timeSynced ? (uint32_t)time(nullptr) : 0;

  JsonObject wifi = d["wifi"].to<JsonObject>();
  wifi["connected"] = WiFi.status() == WL_CONNECTED;
  wifi["ssid"] = WiFi.SSID();
  wifi["ip"] = WiFi.localIP().toString();
  wifi["rssi"] = WiFi.RSSI();
  wifi["mac"] = WiFi.macAddress();
  wifi["reconnects"] = wifiReconnects;

  JsonObject sd = d["sd"].to<JsonObject>();
  sd["ready"] = sdReady;
  sd["cardType"] = sdReady ? cardTypeName(SD.cardType()) : "NONE";
  sd["remounts"] = sdRemounts;

  JsonObject ftp = d["ftp"].to<JsonObject>();
  ftp["running"] = ftpStarted;
  ftp["port"] = 21;
  ftp["passivePort"] = FTP_PASV_PORT;
  ftp["state"] = ftpState;
  ftp["lastActivitySecondsAgo"] =
      lastFtpActivity ? (uint32_t)((millis() - lastFtpActivity) / 1000) : -1;
  sendJson(doc);
}

void handleStorage() {
  if (!authorized()) return;
  JsonDocument doc;
  if (!sdReady) {
    doc["success"] = false;
    doc["message"] = "SD card not mounted";
    sendJson(doc, 503);
    return;
  }
  uint64_t total = SD.totalBytes();
  uint64_t used = SD.usedBytes();
  doc["success"] = true;
  JsonObject d = doc["data"].to<JsonObject>();
  // uint64 values go out as JSON numbers; JS handles them exactly below 2^53.
  d["totalBytes"] = total;
  d["usedBytes"] = used;
  d["freeBytes"] = total - used;
  d["cardSizeBytes"] = SD.cardSize();
  d["cardType"] = cardTypeName(SD.cardType());
  d["fileSystem"] = "FAT";
  sendJson(doc);
}

void handleInfo() {
  if (!authorized()) return;
  JsonDocument doc;
  doc["success"] = true;
  JsonObject d = doc["data"].to<JsonObject>();
  d["firmwareVersion"] = FIRMWARE_VERSION;
  d["hostname"] = DEVICE_HOSTNAME;
  d["chipModel"] = ESP.getChipModel();
  d["chipRevision"] = ESP.getChipRevision();
  d["cpuCores"] = ESP.getChipCores();
  d["cpuFreqMHz"] = ESP.getCpuFreqMHz();
  d["flashSizeBytes"] = ESP.getFlashChipSize();
  d["psramSizeBytes"] = ESP.getPsramSize();
  d["freePsramBytes"] = ESP.getFreePsram();
  d["sdkVersion"] = ESP.getSdkVersion();
  JsonObject pins = d["sdPins"].to<JsonObject>();
  pins["cs"] = SD_CS;
  pins["mosi"] = SD_MOSI;
  pins["sck"] = SD_SCK;
  pins["miso"] = SD_MISO;
  sendJson(doc);
}

void handleNotFound() {
  http.send(404, "application/json", "{\"success\":false,\"message\":\"Not found\"}");
}

void startHTTP() {
  const char *headers[] = {"X-Api-Key"};
  http.collectHeaders(headers, 1);
  http.on("/api/status", HTTP_GET, handleStatus);
  http.on("/api/storage", HTTP_GET, handleStorage);
  http.on("/api/device/info", HTTP_GET, handleInfo);
  http.onNotFound(handleNotFound);
  http.begin();
  Serial.printf("[HTTP] management API on port %d\n", HTTP_PORT);
}

// ---------------------------------------------------------------- main

void setup() {
  Serial.begin(115200);
  delay(300);
  Serial.printf("\nESP32 FTP Drive firmware %s\n", FIRMWARE_VERSION);
  Serial.printf("PSRAM: %u bytes\n", ESP.getPsramSize());

  sdReady = mountSD();
  connectWiFi();
  if (WiFi.status() == WL_CONNECTED) syncTime();

  startHTTP();
  if (sdReady && WiFi.status() == WL_CONNECTED) startFTP();
}

void loop() {
  unsigned long now = millis();

  // Wi-Fi watchdog: setAutoReconnect handles most drops, this catches the rest.
  if (now - lastWifiCheck > 10000) {
    lastWifiCheck = now;
    if (WiFi.status() != WL_CONNECTED) {
      Serial.println("[WiFi] link down, reconnecting");
      WiFi.disconnect();
      WiFi.begin(WIFI_SSID, WIFI_PASSWORD);
      wifiReconnects++;
    } else {
      if (!timeSynced) syncTime();
      if (!ftpStarted && sdReady) startFTP();
    }
  }

  // SD watchdog: if the card vanished, stop advertising it and try to re-mount.
  if (now - lastSdCheck > 5000 && ftpState == "idle") {
    lastSdCheck = now;
    if (sdReady && !sdAlive()) {
      Serial.println("[SD] card lost");
      sdReady = false;
    }
    if (!sdReady) {
      sdReady = mountSD();
      if (sdReady) {
        sdRemounts++;
        if (!ftpStarted && WiFi.status() == WL_CONNECTED) startFTP();
      }
    }
  }

  if (ftpStarted && sdReady) ftpSrv.handleFTP();
  http.handleClient();
}
