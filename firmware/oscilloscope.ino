// ESP32 Oscilloscope — self-contained firmware
//
// The ESP32 IS the server: it hosts its own HTTP + WebSocket API and the
// React app talks to it directly over the LAN — there is no backend
// server. Recordings are written straight to an SD card.
//
// WiFi credentials are NOT hardcoded — they live in NVS (Preferences) and
// are set from the web app's Device Setup page over this device's own HTTP
// API. On first boot the device starts an "Oscilloscope-Setup" access
// point, always reachable at 192.168.4.1, and keeps that AP running
// alongside a normal WiFi connection so it can always be reconfigured.
//
// Design notes that matter if you change this file:
//
//  * Sampling runs in a FreeRTOS task pinned to core 0, not a timer ISR.
//    I2C (Wire) is NOT interrupt-safe on ESP32 — reading the ADC from an
//    ISR will eventually hang or panic. A task with vTaskDelayUntil gives
//    the same timing accuracy safely, and avoids the timerBegin() API
//    differences between ESP32 core 2.x and 3.x.
//  * The ADC runs in CONTINUOUS mode. We just read the latest conversion
//    each tick, which removes the start/settle/read race of single-shot.
//  * Networking stays on core 1 (loop), so WiFi work can never stall
//    acquisition.
//
// Written against the documented ESPAsyncWebServer / Adafruit_ADS1X15 /
// ArduinoJson / SD APIs. NOT yet run on physical hardware — verify the I2C
// scan and SD mount (see firmware/README.md) before trusting readings.

#include <WiFi.h>
#include <SPI.h>
#include <SD.h>
#include <Preferences.h>
#include <Wire.h>
#include <ESPAsyncWebServer.h>   // https://github.com/me-no-dev/ESPAsyncWebServer
#include <AsyncTCP.h>            // https://github.com/me-no-dev/AsyncTCP
#include <ArduinoJson.h>
#include <Adafruit_ADS1X15.h>

#define RATE          800     // samples per second
#define CHUNK_SAMPLES 40      // ~50 ms per chunk — small enough to feel live
#define VREF          6.144f  // ADS1115 full scale at GAIN_TWOTHIRDS
#define SD_CS_PIN     5       // change to match your wiring

const char* SETUP_AP_SSID = "Oscilloscope-Setup";
const char* SETUP_AP_PASS = "12345678";
const char* RECORDINGS_DIR = "/recordings";

Adafruit_ADS1115 ads;
AsyncWebServer server(80);
AsyncWebSocket ws("/ws");
Preferences prefs;

// Double buffer: the sampling task fills one while loop() sends the other,
// so neither ever waits on the other.
int16_t bufA[CHUNK_SAMPLES];
int16_t bufB[CHUNK_SAMPLES];
volatile int16_t* fillBuf = bufA;
volatile int16_t* sendBuf = bufB;
volatile bool chunkReady = false;
volatile uint32_t chunkStartIndex = 0;
portMUX_TYPE mux = portMUX_INITIALIZER_UNLOCKED;

String wifiSsid, wifiPass;
bool sdReady = false;

// ---- live config, mirroring the shape the web app expects ----
// Only ch1 is real hardware. ch2-4 are reported present-but-disabled so the
// app's 4-channel control panel needs no device-specific special casing.
volatile bool ch1Enabled = true;
volatile uint8_t ch1Gain = 1;   // 1, 10 or 100 -> ADS1115 PGA setting
String ch1Coupling = "DC";
String trigMode = "auto";
float trigLevel = 0;
String trigSource = "ch1";
volatile bool gainDirty = false;

adsGain_t gainToPga(uint8_t g) {
  if (g >= 100) return GAIN_SIXTEEN;    // ±0.256 V
  if (g >= 10)  return GAIN_ONE;        // ±4.096 V
  return GAIN_TWOTHIRDS;                // ±6.144 V, matches VREF
}

// ---------- acquisition task (core 0) ----------
void samplingTask(void* pv) {
  const TickType_t period = pdMS_TO_TICKS(1000) / RATE > 0
                              ? pdMS_TO_TICKS(1000) / RATE
                              : 1;
  TickType_t last = xTaskGetTickCount();
  uint16_t head = 0;
  uint32_t sampleIndex = 0;

  for (;;) {
    vTaskDelayUntil(&last, period);

    // Gain changes must happen on this task — Wire isn't thread-safe and
    // every other I2C access lives here.
    if (gainDirty) {
      ads.setGain(gainToPga(ch1Gain));
      ads.startADCReading(MUX_BY_CHANNEL[0], /*continuous=*/true);
      gainDirty = false;
    }

    if (!ch1Enabled) continue;

    int16_t raw = ads.getLastConversionResults();
    fillBuf[head++] = raw;

    if (head >= CHUNK_SAMPLES) {
      head = 0;
      portENTER_CRITICAL(&mux);
      volatile int16_t* tmp = fillBuf;
      fillBuf = sendBuf;
      sendBuf = tmp;
      chunkStartIndex = sampleIndex;
      chunkReady = true;
      portEXIT_CRITICAL(&mux);
      sampleIndex += CHUNK_SAMPLES;
    }
  }
}

// ---------- WebSocket (device -> every connected browser) ----------
// Built by hand rather than with ArduinoJson: this runs 20x/second and a
// fixed-size document large enough for 40 samples would be wasteful and
// easy to silently overflow.
void broadcastChunk(const int16_t* samples, uint16_t n, uint32_t startIndex) {
  if (ws.count() == 0) return;
  // Skip a frame rather than let the TCP queue grow — a backed-up socket is
  // what makes a live trace stutter.
  if (!ws.availableForWriteAll()) return;

  String out;
  out.reserve(64 + n * 7);
  out += F("{\"type\":\"samples\",\"ch\":\"ch1\",\"t0\":");
  out += String((double)startIndex / RATE * 1000.0, 3);
  out += F(",\"dt\":");
  out += String(1.0 / RATE, 8);
  out += F(",\"data\":[");
  for (uint16_t i = 0; i < n; i++) {
    if (i) out += ',';
    out += samples[i];
  }
  out += F("]}");
  ws.textAll(out);
}

void broadcastStatus() {
  if (ws.count() == 0) return;
  String out;
  out.reserve(96);
  out += F("{\"type\":\"status\",\"ip\":\"");
  out += WiFi.status() == WL_CONNECTED ? WiFi.localIP().toString() : WiFi.softAPIP().toString();
  out += F("\",\"rssi\":");
  out += WiFi.status() == WL_CONNECTED ? WiFi.RSSI() : 0;
  out += F(",\"rate\":");
  out += RATE;
  out += '}';
  ws.textAll(out);
}

// ---------- config JSON ----------
void writeConfigJson(JsonDocument& d) {
  JsonObject channels = d.createNestedObject("channels");
  JsonObject c1 = channels.createNestedObject("ch1");
  c1["enabled"] = ch1Enabled;
  c1["gain"] = ch1Gain;
  c1["coupling"] = ch1Coupling;
  // Simulator-only fields, present so the app's ControlPanel needs no
  // device-vs-simulator branching. Meaningless on real hardware.
  c1["waveform"] = "sine";
  c1["freqHz"] = 0;
  c1["amplitudeV"] = 0;
  c1["noise"] = 0;
  c1["dutyPercent"] = 50;
  c1["offsetV"] = 0;
  const char* others[] = {"ch2", "ch3", "ch4"};
  for (uint8_t i = 0; i < 3; i++) {
    JsonObject c = channels.createNestedObject(others[i]);
    c["enabled"] = false;
    c["gain"] = 1;
    c["coupling"] = "DC";
    c["waveform"] = "sine";
    c["freqHz"] = 0;
    c["amplitudeV"] = 0;
    c["noise"] = 0;
    c["dutyPercent"] = 50;
    c["offsetV"] = 0;
  }
  JsonObject trig = d.createNestedObject("trigger");
  trig["mode"] = trigMode;
  trig["level"] = trigLevel;
  trig["source"] = trigSource;
}

void applyConfigPatch(JsonObject patch) {
  JsonObject ch1 = patch["channels"]["ch1"];
  if (!ch1.isNull()) {
    if (!ch1["enabled"].isNull()) ch1Enabled = ch1["enabled"].as<bool>();
    if (!ch1["coupling"].isNull()) ch1Coupling = ch1["coupling"].as<const char*>();
    if (!ch1["gain"].isNull()) {
      uint8_t g = ch1["gain"].as<uint8_t>();
      if (g != ch1Gain) {
        ch1Gain = g;
        gainDirty = true;   // applied by the sampling task, which owns I2C
      }
    }
  }
  JsonObject trig = patch["trigger"];
  if (!trig.isNull()) {
    if (!trig["mode"].isNull()) trigMode = trig["mode"].as<const char*>();
    if (!trig["level"].isNull()) trigLevel = trig["level"].as<float>();
    if (!trig["source"].isNull()) trigSource = trig["source"].as<const char*>();
  }
}

// ---------- HTTP helpers ----------
void addCors(AsyncWebServerResponse* res) {
  res->addHeader("Access-Control-Allow-Origin", "*");
  res->addHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
  res->addHeader("Access-Control-Allow-Headers", "Content-Type");
}

void sendJson(AsyncWebServerRequest* request, int code, const String& body) {
  AsyncWebServerResponse* res = request->beginResponse(code, "application/json", body);
  addCors(res);
  request->send(res);
}

void handleOptions(AsyncWebServerRequest* request) {
  AsyncWebServerResponse* res = request->beginResponse(204);
  addCors(res);
  request->send(res);
}

// ---------- /info, /wifi ----------
void handleInfo(AsyncWebServerRequest* request) {
  StaticJsonDocument<384> d;
  d["connected"] = WiFi.status() == WL_CONNECTED;
  d["ip"] = WiFi.status() == WL_CONNECTED ? WiFi.localIP().toString() : "";
  d["rssi"] = WiFi.status() == WL_CONNECTED ? WiFi.RSSI() : 0;
  d["apIp"] = WiFi.softAPIP().toString();
  d["ssid"] = wifiSsid;
  d["sdReady"] = sdReady;
  d["rate"] = RATE;
  String out;
  serializeJson(d, out);
  sendJson(request, 200, out);
}

String wifiBody;
void handleWifiPost(AsyncWebServerRequest* request) {
  StaticJsonDocument<256> d;
  DeserializationError err = deserializeJson(d, wifiBody);
  wifiBody = "";
  if (err) {
    sendJson(request, 400, F("{\"ok\":false,\"error\":\"bad json\"}"));
    return;
  }
  if (!d["ssid"].isNull()) prefs.putString("ssid", d["ssid"].as<const char*>());
  if (!d["password"].isNull()) prefs.putString("pass", d["password"].as<const char*>());

  sendJson(request, 200, F("{\"ok\":true,\"rebooting\":true}"));
  // Give the response time to flush before the reboot drops the socket.
  delay(400);
  ESP.restart();
}

// ---------- /config ----------
void handleConfigGet(AsyncWebServerRequest* request) {
  StaticJsonDocument<1024> d;
  writeConfigJson(d);
  String out;
  serializeJson(d, out);
  sendJson(request, 200, out);
}

String configBody;
void handleConfigPost(AsyncWebServerRequest* request) {
  StaticJsonDocument<1024> patch;
  if (!deserializeJson(patch, configBody)) applyConfigPatch(patch.as<JsonObject>());
  configBody = "";
  handleConfigGet(request);
}

// ---------- /recordings ----------
// Routes use a ?id= query parameter rather than a path segment. Path-regex
// routing in ESPAsyncWebServer needs ASYNCWEBSERVER_REGEX defined when the
// *library* is compiled, which a plain Arduino IDE install won't do — the
// routes would silently 404. Query params always work.
String makeRecordingId() {
  char buf[24];
  snprintf(buf, sizeof(buf), "%08lx%04x", (unsigned long)millis(), (unsigned)(esp_random() & 0xFFFF));
  return String(buf);
}

String recordingPath(const String& id) {
  return String(RECORDINGS_DIR) + "/" + id + ".json";
}

// Rejects anything that could escape the recordings directory.
bool validId(const String& id) {
  if (id.length() == 0 || id.length() > 32) return false;
  for (size_t i = 0; i < id.length(); i++) {
    char c = id[i];
    if (!isalnum(c) && c != '-' && c != '_') return false;
  }
  return true;
}

void handleRecordingsList(AsyncWebServerRequest* request) {
  AsyncResponseStream* out = request->beginResponseStream("application/json");
  addCors(out);
  out->print('[');

  File dir = SD.open(RECORDINGS_DIR);
  bool first = true;
  if (dir) {
    File f = dir.openNextFile();
    while (f) {
      if (!f.isDirectory()) {
        StaticJsonDocument<96> filter;
        filter["name"] = true;
        filter["createdAt"] = true;
        filter["durationMs"] = true;
        filter["sampleRate"] = true;
        filter["pointCount"] = true;
        filter["measurements"] = true;

        StaticJsonDocument<512> meta;
        if (!deserializeJson(meta, f, DeserializationOption::Filter(filter))) {
          String fname = String(f.name());
          int slash = fname.lastIndexOf('/');
          String id = slash >= 0 ? fname.substring(slash + 1) : fname;
          if (id.endsWith(".json")) id = id.substring(0, id.length() - 5);
          meta["id"] = id;
          if (!first) out->print(',');
          String metaStr;
          serializeJson(meta, metaStr);
          out->print(metaStr);
          first = false;
        }
      }
      f.close();
      f = dir.openNextFile();
    }
    dir.close();
  }
  out->print(']');
  request->send(out);
}

void handleRecordingGet(AsyncWebServerRequest* request) {
  if (!request->hasParam("id")) { sendJson(request, 400, F("{\"error\":\"missing id\"}")); return; }
  String id = request->getParam("id")->value();
  if (!validId(id)) { sendJson(request, 400, F("{\"error\":\"bad id\"}")); return; }
  String path = recordingPath(id);
  if (!sdReady || !SD.exists(path)) { sendJson(request, 404, F("{\"error\":\"not found\"}")); return; }
  AsyncWebServerResponse* res = request->beginResponse(SD, path, "application/json");
  addCors(res);
  request->send(res);
}

void handleRecordingDelete(AsyncWebServerRequest* request) {
  if (!request->hasParam("id")) { sendJson(request, 400, F("{\"error\":\"missing id\"}")); return; }
  String id = request->getParam("id")->value();
  if (!validId(id)) { sendJson(request, 400, F("{\"error\":\"bad id\"}")); return; }
  String path = recordingPath(id);
  if (!sdReady || !SD.exists(path) || !SD.remove(path)) {
    sendJson(request, 404, F("{\"error\":\"not found\"}"));
    return;
  }
  AsyncWebServerResponse* res = request->beginResponse(204);
  addCors(res);
  request->send(res);
}

// Captures can be hundreds of KB, so stream the body to SD instead of
// buffering it in RAM.
File recordingFile;
String pendingRecordingId;
bool recordingWriteOk = false;

void handleRecordingUploadBody(AsyncWebServerRequest* request, uint8_t* data, size_t len,
                               size_t index, size_t total) {
  if (index == 0) {
    recordingWriteOk = false;
    pendingRecordingId = "";
    if (sdReady) {
      pendingRecordingId = makeRecordingId();
      recordingFile = SD.open(recordingPath(pendingRecordingId), FILE_WRITE);
      recordingWriteOk = (bool)recordingFile;
    }
  }

  if (recordingWriteOk && recordingFile) {
    if (recordingFile.write(data, len) != len) recordingWriteOk = false;
  }

  if (index + len >= total) {
    if (recordingFile) recordingFile.close();
    if (!sdReady) {
      sendJson(request, 503, F("{\"ok\":false,\"error\":\"no sd card\"}"));
      return;
    }
    if (!recordingWriteOk) {
      if (pendingRecordingId.length()) SD.remove(recordingPath(pendingRecordingId));
      sendJson(request, 500, F("{\"ok\":false,\"error\":\"sd write failed\"}"));
      return;
    }
    String out = F("{\"ok\":true,\"id\":\"");
    out += pendingRecordingId;
    out += F("\"}");
    sendJson(request, 201, out);
  }
}

void setupRoutes() {
  server.on("/info", HTTP_GET, handleInfo);
  server.on("/info", HTTP_OPTIONS, handleOptions);

  server.on("/wifi", HTTP_OPTIONS, handleOptions);
  server.on("/wifi", HTTP_POST,
    [](AsyncWebServerRequest* r) {}, nullptr,
    [](AsyncWebServerRequest* r, uint8_t* data, size_t len, size_t index, size_t total) {
      if (index == 0) wifiBody = "";
      for (size_t i = 0; i < len; i++) wifiBody += (char)data[i];
      if (index + len >= total) handleWifiPost(r);
    });

  server.on("/config", HTTP_GET, handleConfigGet);
  server.on("/config", HTTP_OPTIONS, handleOptions);
  server.on("/config", HTTP_POST,
    [](AsyncWebServerRequest* r) {}, nullptr,
    [](AsyncWebServerRequest* r, uint8_t* data, size_t len, size_t index, size_t total) {
      if (index == 0) configBody = "";
      for (size_t i = 0; i < len; i++) configBody += (char)data[i];
      if (index + len >= total) handleConfigPost(r);
    });

  server.on("/recordings", HTTP_GET, handleRecordingsList);
  server.on("/recordings", HTTP_OPTIONS, handleOptions);
  server.on("/recordings", HTTP_POST,
    [](AsyncWebServerRequest* r) {}, nullptr, handleRecordingUploadBody);

  server.on("/recording", HTTP_GET, handleRecordingGet);
  server.on("/recording", HTTP_DELETE, handleRecordingDelete);
  server.on("/recording", HTTP_OPTIONS, handleOptions);

  server.onNotFound([](AsyncWebServerRequest* r) {
    if (r->method() == HTTP_OPTIONS) { handleOptions(r); return; }
    sendJson(r, 404, F("{\"error\":\"not found\"}"));
  });

  server.addHandler(&ws);
  server.begin();
}

// ---------- WiFi ----------
void connectWifi() {
  // AP+STA together: the setup page stays reachable at 192.168.4.1 whether
  // or not the device has also joined your network.
  WiFi.mode(WIFI_AP_STA);
  WiFi.softAP(SETUP_AP_SSID, SETUP_AP_PASS);
  Serial.printf("Setup AP: %s @ %s\n", SETUP_AP_SSID, WiFi.softAPIP().toString().c_str());

  if (wifiSsid.length() == 0) {
    Serial.println("No WiFi saved yet — join the setup AP and use the app's Device setup tab.");
    return;
  }

  WiFi.begin(wifiSsid.c_str(), wifiPass.c_str());
  Serial.printf("Connecting to %s", wifiSsid.c_str());
  for (int i = 0; i < 40 && WiFi.status() != WL_CONNECTED; i++) {
    delay(250);
    Serial.print('.');
  }
  Serial.println();

  if (WiFi.status() == WL_CONNECTED) {
    Serial.print("Connected. Put this IP into the app's Device setup tab: ");
    Serial.println(WiFi.localIP());
  } else {
    Serial.println("Could not join that network — check the SSID/password in Device setup.");
  }
}

// ---------- setup ----------
void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\nESP32 Oscilloscope starting…");

  prefs.begin("osc", false);
  wifiSsid = prefs.getString("ssid", "");
  wifiPass = prefs.getString("pass", "");

  Wire.begin(21, 22);
  Wire.setClock(400000);            // fast mode — needed to sustain 800 SPS

  if (!ads.begin(0x48)) {
    Serial.println("ADS1115 not found at 0x48. Check SDA=21, SCL=22, VDD=3V3, ADDR->GND.");
    Serial.println("Halting — fix the wiring and reset.");
    while (true) delay(1000);
  }
  ads.setGain(gainToPga(ch1Gain));
  ads.setDataRate(RATE_ADS1115_860SPS);
  ads.startADCReading(MUX_BY_CHANNEL[0], /*continuous=*/true);
  Serial.println("ADS1115 ready.");

  sdReady = SD.begin(SD_CS_PIN);
  if (sdReady) {
    if (!SD.exists(RECORDINGS_DIR)) SD.mkdir(RECORDINGS_DIR);
    Serial.println("SD card ready.");
  } else {
    Serial.println("SD card not detected — everything works except saving recordings.");
    Serial.println("Check CS pin (SD_CS_PIN), wiring, and that the card is FAT32.");
  }

  connectWifi();
  setupRoutes();
  Serial.println("HTTP + WebSocket server started on port 80.");

  // Acquisition on core 0, networking on core 1.
  xTaskCreatePinnedToCore(samplingTask, "sampling", 4096, nullptr, 3, nullptr, 0);
  Serial.println("Sampling task running. Ready.");
}

void loop() {
  ws.cleanupClients();

  if (chunkReady) {
    static int16_t local[CHUNK_SAMPLES];
    uint32_t startIndex;
    portENTER_CRITICAL(&mux);
    memcpy(local, (const void*)sendBuf, sizeof(local));
    startIndex = chunkStartIndex;
    chunkReady = false;
    portEXIT_CRITICAL(&mux);

    broadcastChunk(local, CHUNK_SAMPLES, startIndex);
  }

  static uint32_t lastStatus = 0;
  if (millis() - lastStatus > 5000) {
    broadcastStatus();
    lastStatus = millis();
  }

  delay(1);   // yields to the IDLE task so the watchdog stays happy
}
