# ESP32 Oscilloscope — Web App

A live, browser-based oscilloscope. The ESP32 samples your signal, hosts
its own HTTP + WebSocket API, and stores recordings on an SD card. The
React app connects to it directly over your LAN.

**There is no backend server.** Nothing to deploy, host, or keep running —
the frontend is a static site and the device serves its own data.

```
ESP32 (ADS1115 + SD card, hosts HTTP + WS)  ◀──LAN──▶  React app (browser)
                                                        │
Test mode: signal generator runs in the browser ────────┘
```

## Quick start (no hardware needed)

```bash
cd frontend && npm install && npm run dev
```

Open the URL Vite prints (default `http://localhost:5173`). The app starts
in **Test** mode, where the signal generator runs entirely in your browser
— the live trace, all controls, cursors, recording and the data table work
immediately with no ESP32 and no server.

## Test vs. Live

The toggle in the header:

- **Test** — a client-side signal generator feeds the scope. Zero network
  calls. Great for exploring the app, demos, or frontend development.
- **Live** — connects to a real ESP32 at the IP set in **Device setup**.
  If nothing is connected, you get an honest "no signal" screen (with a
  little something to watch) rather than fake data.

## Project layout

- **`frontend/`** — Vite + React, deployable as a static site anywhere
  (Vercel, Netlify, GitHub Pages, or straight off your machine). Live
  canvas scope with axis scales and draggable measurement cursors, full
  control panel (channel/gain/timebase/trigger/coupling), a virtualized
  data table, recordings browser with playback, device setup, and an
  in-app guide.
- **`firmware/`** — `oscilloscope.ino`, the ESP32 sketch. Self-contained
  server + SD-card recording storage. See `firmware/README.md` for wiring,
  flashing, and the full API. **Untested against physical hardware** —
  none was available during development.
- **`reference/`** — the original static build-manual HTML this app's
  visual design and hardware spec are based on.

## Tabs and the admin gate

By default the app shows just **Data table** and **Recordings**, so someone
opening it lands on a clean instrument. The user icon in the header signs
in and reveals the technical tabs:

| Tab | What it's for |
| --- | --- |
| Setup | Parts list and step-by-step build instructions |
| Wiring | Pin-by-pin circuit diagrams (ADS1115, SD card, analog front end) |
| Device setup | Point the app at your ESP32 and configure its WiFi |
| Firmware | The complete `.ino` source, syntax-highlighted, copy/download |
| Guide | What every control on the scope does |

> **The sign-in is a UI gate, not security.** With no backend there's
> nothing to verify credentials against, so they're compiled into the
> JavaScript bundle and readable by anyone who looks. It exists to keep
> technical panels out of a casual user's way — don't put anything
> sensitive behind it. Credentials live in `frontend/src/hooks/useAuth.js`.

## Connecting to real hardware

1. Flash `firmware/oscilloscope.ino` (see `firmware/README.md` for
   libraries and wiring, including the SD card module).
2. Join the device's `Oscilloscope-Setup` WiFi network (password
   `12345678`).
3. In the app's **Device setup** tab, set Device IP to `192.168.4.1`, hit
   **Check status**, then give it your WiFi credentials and save. The
   device reboots and joins your network.
4. Put the device's new LAN IP into Device IP, flip the header toggle to
   **Live**, and you're reading real signals.

The device IP is remembered in your browser, so you only do this once.

## Configuration

No `.env` files, no build-time config. The only setting is the **Device
IP**, entered in the app and persisted to `localStorage`. Changing
networks or devices is a UI change, not a rebuild.

## Deploying the frontend

It's a plain static build — no server-side anything:

```bash
cd frontend && npm run build
```

Serve `frontend/dist/` from any static host. On Vercel, import the repo
and set **Root Directory** to `frontend`; the Vite preset handles the
rest, and there are no environment variables to configure.

One caveat worth knowing: browsers block `https://` pages from calling
`http://` devices on your LAN (mixed content). So a Vercel-hosted copy
can't talk to the ESP32 directly — for Live mode, run the app locally
(`npm run dev`), or serve the built files over plain HTTP on your network.
A hosted copy still works fully in Test mode.
