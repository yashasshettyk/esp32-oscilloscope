import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RingBuffer } from "../utils/ringBuffer.js";
import { shapeValue, voltsToRaw } from "../utils/waveform.js";
import { deepMerge } from "../utils/deepMerge.js";

const RATE = 800; // samples per second, matches the ESP32 firmware's real rate
const CHUNK_MS = 50; // ~20 chunks/sec — fast enough to feel instant, cheap either way
const CHUNK_SAMPLES = Math.round((RATE * CHUNK_MS) / 1000);
const BUFFER_SECONDS = 12;
const BUFFER_CAPACITY = RATE * BUFFER_SECONDS;

const defaultChannel = (overrides = {}) => ({
  enabled: false,
  waveform: "sine",
  freqHz: 1000,
  amplitudeV: 1.5,
  offsetV: 0,
  noise: 8,
  dutyPercent: 50,
  coupling: "DC",
  gain: 1,
  ...overrides,
});

function defaultConfig() {
  return {
    channels: {
      // Defaults sit well below Nyquist (800 SPS) so a sine actually looks
      // like a sine out of the box. At 20 Hz you get 40 samples per cycle;
      // push past ~80 Hz and the trace visibly turns into straight segments,
      // which is real behaviour, not a rendering bug — see the samples/cycle
      // readout next to the frequency control.
      ch1: defaultChannel({ enabled: true, waveform: "sine", freqHz: 20, amplitudeV: 1.5, noise: 4 }),
      ch2: defaultChannel({ waveform: "square", freqHz: 25, amplitudeV: 1.0, noise: 3 }),
      ch3: defaultChannel({ waveform: "tri", freqHz: 15, amplitudeV: 2.0, noise: 3 }),
      ch4: defaultChannel({ waveform: "pwm", freqHz: 10, amplitudeV: 3.3, noise: 3, dutyPercent: 28 }),
    },
    trigger: { mode: "auto", level: 0, source: "ch1" },
  };
}

// Runs the whole signal-generator entirely in the browser — zero network
// calls. This is what makes Test mode work with no backend and no device.
export function useTestSource() {
  const [config, setConfig] = useState(defaultConfig);
  const configRef = useRef(config);
  configRef.current = config;

  const buffersRef = useRef({});
  const subscribersRef = useRef(new Set());
  const phaseRef = useRef({ ch1: 0, ch2: 0, ch3: 0, ch4: 0 });
  const sampleIndexRef = useRef(0);

  const getBuffer = useCallback((channelId) => {
    if (!buffersRef.current[channelId]) buffersRef.current[channelId] = new RingBuffer(BUFFER_CAPACITY);
    return buffersRef.current[channelId];
  }, []);

  const subscribe = useCallback((cb) => {
    subscribersRef.current.add(cb);
    return () => subscribersRef.current.delete(cb);
  }, []);

  useEffect(() => {
    const iv = setInterval(() => {
      const { channels } = configRef.current;
      const dt = 1 / RATE;
      const t0 = (sampleIndexRef.current / RATE) * 1000;

      for (const [id, cfg] of Object.entries(channels)) {
        if (!cfg.enabled) continue;
        const samples = new Array(CHUNK_SAMPLES);
        const w = cfg.freqHz * 2 * Math.PI * dt;
        for (let i = 0; i < CHUNK_SAMPLES; i++) {
          let v = shapeValue(cfg.waveform, phaseRef.current[id], cfg.dutyPercent) * cfg.amplitudeV;
          if (cfg.coupling === "DC") v += cfg.offsetV;
          if (cfg.noise > 0) v += (Math.random() - 0.5) * (cfg.noise / 100) * 0.6;
          samples[i] = voltsToRaw(v, cfg.gain);
          phaseRef.current[id] += w;
        }
        getBuffer(id).push(samples, t0, dt);
        const msg = { channel: id, samples, t0, dt };
        for (const cb of subscribersRef.current) cb(msg);
      }
      sampleIndexRef.current += CHUNK_SAMPLES;
    }, CHUNK_MS);
    return () => clearInterval(iv);
  }, [getBuffer]);

  const updateConfig = useCallback((patch) => {
    setConfig((prev) => deepMerge(prev, patch));
  }, []);

  // Memoized: a fresh object here would change identity on every render and
  // invalidate anything downstream that keys off `status`.
  const status = useMemo(
    () => ({ source: "simulated", mode: "test", rate: RATE, ip: "simulated", rssi: null, connectedAt: null }),
    []
  );

  return { config, updateConfig, status, connected: true, getBuffer, subscribe };
}
