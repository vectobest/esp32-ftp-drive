# Hardware wiring

## Parts

- ESP32-S3 DevKit (N16R8: 16 MB flash, 8 MB octal PSRAM), USB-C
- microSD SPI breakout module
- microSD card, 32 GB, formatted **FAT32** (cards over 32 GB come as exFAT and must be reformatted)
- 5 V USB supply that can deliver at least 1 A

## Pins

| SD module | ESP32-S3 | Notes |
|---|---|---|
| CS   | GPIO 10 | |
| MOSI | GPIO 11 | sometimes labelled DI |
| SCK  | GPIO 12 | sometimes labelled CLK |
| MISO | GPIO 13 | sometimes labelled DO |
| VCC  | 3V3 **or** 5V | see below |
| GND  | GND | |

These are the default FSPI pins on most ESP32-S3 DevKitC boards, so they are a safe choice.
Change them in `config.h` if your board differs.

**Don't use GPIO 26–37 on the N16R8.** The flash and octal PSRAM use them. Also avoid GPIO 0, 3, 45
and 46 (strapping pins) and GPIO 19/20 (native USB).

### VCC: check your module

- Modules **with** an AMS1117 regulator and level shifter (the common blue board with 6 pins): connect VCC to **5V**.
- Bare modules / adapters **without** a regulator: connect VCC to **3V3** only. 5 V will kill the card.

## Tips

- Keep jumper wires short (under 10 cm). Long wires cause CRC errors at 20 MHz. If you see mount
  failures or corrupt files, set `SD_SPI_HZ` to `4000000` in `config.h`.
- SD cards draw current spikes when they write. Some modules need a 10–100 µF capacitor across VCC/GND.
- Format with the official SD Association formatter, or `diskutil eraseDisk FAT32 NAS MBRFormat /dev/diskN` on macOS.
