/*
  Phase 1 hardware check: flash this first, before the NAS firmware.
  It mounts the card, writes a file, reads it back and prints capacity.
  Open Serial Monitor at 115200 baud.
*/
#include <SPI.h>
#include <SD.h>

#define SD_CS    10
#define SD_MOSI  11
#define SD_SCK   12
#define SD_MISO  13

SPIClass sdSPI(FSPI);

void setup() {
  Serial.begin(115200);
  delay(1000);
  Serial.println("\n--- SD self test ---");
  sdSPI.begin(SD_SCK, SD_MISO, SD_MOSI, SD_CS);
  if (!SD.begin(SD_CS, sdSPI, 4000000)) {
    Serial.println("FAIL: SD.begin() - check wiring, 3.3V supply, FAT32 format");
    return;
  }
  Serial.printf("Card type: %d (1=MMC 2=SDSC 3=SDHC)\n", SD.cardType());
  Serial.printf("Card size: %llu MB\n", SD.cardSize() / (1024ULL * 1024ULL));
  Serial.printf("FAT total: %llu bytes, used: %llu bytes\n", SD.totalBytes(), SD.usedBytes());

  const char *path = "/selftest.txt";
  File f = SD.open(path, FILE_WRITE);
  if (!f) { Serial.println("FAIL: open for write"); return; }
  f.println("ESP32 FTP Drive self test");
  f.close();

  f = SD.open(path);
  if (!f) { Serial.println("FAIL: open for read"); return; }
  String line = f.readStringUntil('\n');
  f.close();
  SD.remove(path);

  if (line.startsWith("ESP32 FTP Drive self test")) Serial.println("PASS: write/read OK");
  else Serial.println("FAIL: read back mismatch");
}

void loop() {}
