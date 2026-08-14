// Talks directly to the ESP32 on the local network — there is no backend
// server in this architecture. The device hosts its own HTTP + WebSocket
// API and stores recordings on its SD card.
const TIMEOUT_MS = 6000;

function fetchWithTimeout(url, options, timeoutMs = TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  return fetch(url, { ...options, signal: controller.signal }).finally(() => clearTimeout(timer));
}

async function json(res) {
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
  if (res.status === 204) return null;
  return res.json();
}

export const deviceApi = {
  wsUrl: (ip) => `ws://${ip}/ws`,

  info: (ip) => fetchWithTimeout(`http://${ip}/info`).then(json),

  getConfig: (ip) => fetchWithTimeout(`http://${ip}/config`).then(json),
  updateConfig: (ip, patch) =>
    fetchWithTimeout(`http://${ip}/config`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).then(json),

  setWifi: (ip, data) =>
    fetchWithTimeout(`http://${ip}/wifi`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }).then(json),

  // Single-recording routes take ?id= rather than a path segment: path-regex
  // routing in ESPAsyncWebServer needs a build flag the Arduino IDE doesn't
  // set, so path-style routes would silently 404 on a stock install.
  listRecordings: (ip) => fetchWithTimeout(`http://${ip}/recordings`).then(json),
  getRecording: (ip, id) =>
    fetchWithTimeout(`http://${ip}/recording?id=${encodeURIComponent(id)}`).then(json),
  createRecording: (ip, data) =>
    fetchWithTimeout(
      `http://${ip}/recordings`,
      { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) },
      20000 // writing a large capture to SD over WiFi can take a while
    ).then(json),
  deleteRecording: (ip, id) =>
    fetchWithTimeout(`http://${ip}/recording?id=${encodeURIComponent(id)}`, { method: "DELETE" }).then(json),
};

export function isTimeoutError(err) {
  return err?.name === "AbortError";
}
