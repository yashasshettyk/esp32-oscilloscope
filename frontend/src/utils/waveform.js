// Test-mode signal shapes, generated entirely client-side — no server
// involved. Mirrors the math the ESP32 firmware's real ADC readings would
// produce, so switching between Test and Live looks/behaves consistently.
import { VREF } from "./measurements.js";

export function shapeValue(waveform, phase, dutyPercent = 50) {
  const t = phase;
  switch (waveform) {
    case "square":
      return Math.sign(Math.sin(t)) || 1;
    case "tri":
      return (2 / Math.PI) * Math.asin(Math.sin(t));
    case "pwm": {
      const frac = ((t / (2 * Math.PI)) % 1 + 1) % 1;
      return frac < dutyPercent / 100 ? 1 : -1;
    }
    default:
      return Math.sin(t);
  }
}

export function voltsToRaw(volts, gain = 1) {
  const raw = Math.round((volts / VREF) * gain * 32767);
  return Math.max(-32768, Math.min(32767, raw));
}
