# Firmware — oscilloscope.ino

The ESP32 **is** the server. It samples the ADS1115, hosts its own HTTP +
WebSocket API, and stores recordings on an SD card. The web app connects
to it directly over your LAN — there is no separate backend to run or
deploy.

WiFi credentials are **not** hardcoded — you set them from the web app's
**Device setup** tab after flashing, so changing networks later never
means re-flashing.

## Libraries (Arduino IDE → Tools → Manage Libraries)

- `Adafruit ADS1X15` — ADC driver
- `ArduinoJson` (v6)
- `ESP Async WebServer` (me-no-dev)
- `AsyncTCP` (me-no-dev) — required by the above

`WiFi`, `SPI`, `SD`, `Wire` and `Preferences` ship with the ESP32 board
package, no separate install needed.

Board manager URL, if the ESP32 core isn't installed yet:
`https://espressif.github.io/arduino-esp32/package_esp32_index.json`

## Wiring

**ADS1115** (I²C): SDA→GPIO21, SCL→GPIO22, VDD→3V3 (not 5V), GND→GND,
ADDR→GND (sets address 0x48).

**SD card module** (SPI): CS→GPIO5, SCK→GPIO18, MOSI→GPIO23, MISO→GPIO19,
VCC→3V3 (unless your module has a 5V regulator), GND→GND. If your CS is on
a different pin, change `SD_CS_PIN` at the top of the sketch. Format the
card as FAT32.

See [`../reference/esp32-oscilloscope-readme-md.html`](../reference/esp32-oscilloscope-readme-md.html)
for the full analog front-end schematic and bring-up order.

## Flashing

Flash `oscilloscope.ino` as-is — nothing to edit (unless your SD CS pin
differs). On first boot it starts an access point:

```
SSID: Oscilloscope-Setup
Password: 12345678
```

That AP stays up permanently alongside a normal WiFi connection once
configured, so the device is always reachable at `192.168.4.1` for
reconfiguration, in addition to whatever LAN IP it gets.

## Setup from the web app

1. Run the web app (`cd ../frontend && npm run dev`) — or open its
   deployed URL.
2. Join the `Oscilloscope-Setup` WiFi network from your phone/laptop.
3. Go to the **Device setup** tab, set Device IP to `192.168.4.1`, and hit
   **Check status** — you should see the device respond, including whether
   the SD card was detected.
4. Enter your home/lab WiFi SSID and password, then **Save to device**.
   The ESP32 saves them to flash and reboots.
5. Reconnect your phone/laptop to your normal WiFi, find the ESP32's new
   LAN IP (serial monitor at 115200 baud, or your router's client list),
   and put that in Device IP.
6. Flip the header toggle to **Live** — the trace is now your real signal.

To reconfigure later, open Device setup again; the setup AP and local API
are always running, so no flash erase or button-holding needed.

## HTTP / WebSocket API

The web app uses these directly:

| Route | Method | Purpose |
| --- | --- | --- |
| `/ws` | WS | Live sample stream (pushed continuously) |
| `/info` | GET | WiFi state, IP, RSSI, saved SSID, SD status |
| `/wifi` | POST | Save WiFi credentials (reboots) |
| `/config` | GET/POST | Channel gain/coupling/enable, trigger settings |
| `/recordings` | GET | List saved captures (metadata only) |
| `/recordings` | POST | Save a capture to the SD card |
| `/recording?id=<id>` | GET | Full capture including all samples |
| `/recording?id=<id>` | DELETE | Remove a capture from the SD card |

Single-capture routes take a query parameter rather than a path segment on
purpose: path-regex routing in ESPAsyncWebServer only works if the library
itself is compiled with `ASYNCWEBSERVER_REGEX`, which a stock Arduino IDE
install does not do — those routes would silently 404.

## Implementation notes

Worth knowing before you change the sketch:

- **Sampling runs in a FreeRTOS task pinned to core 0, not a timer ISR.**
  I²C (`Wire`) is not interrupt-safe on ESP32 — reading the ADC from an ISR
  will eventually hang or panic. A task with `vTaskDelayUntil` gives the
  same timing accuracy safely, and sidesteps the `timerBegin()` API change
  between ESP32 core 2.x and 3.x, so this compiles on either.
- **The ADC runs in continuous mode.** Each tick just reads the most recent
  conversion, which removes the start/settle/read race of single-shot mode.
- **Networking stays on core 1** (`loop`), so WiFi work can never stall
  acquisition.
- Sample chunks are serialised by hand rather than with ArduinoJson: that
  path runs 20×/second, and a fixed-size document big enough for it is easy
  to silently overflow.
- Chunks are dropped rather than queued when the socket is backed up
  (`ws.availableForWriteAll()`), because a growing TCP queue is what makes a
  live trace stutter.

## Untested against hardware

This firmware was written against the documented library APIs but has not
been run on a physical ESP32 + ADS1115 + SD module — none was available
during development. Before trusting it:

- Run an I²C scanner and confirm `0x48` appears.
- Check the GND/3V3 rails and the tie-to-GND / tie-to-3V3 A0 readings from
  the manual's "Build order" section.
- Confirm the serial log prints `SD card ready.` — if not, recheck the CS
  pin and card format.
