// Ported from the firmware's measurement functions (documented in the
// reference manual) so the web app's readout matches what the real ESP32
// would report.
export const VREF = 6.144; // ADS1115 full scale at GAIN_TWOTHIRDS

export function rawToVolts(raw, gain = 1, vref = VREF) {
  return (raw / 32767) * vref / gain;
}

export function computeMeasurements(values, times, { gain = 1, vref = 6.144 } = {}) {
  const n = values.length;
  if (n < 2) return null;

  let sum = 0, hi = values[0], lo = values[0];
  for (let i = 0; i < n; i++) {
    const v = values[i];
    sum += v;
    if (v > hi) hi = v;
    if (v < lo) lo = v;
  }
  const mid = sum / n;

  let crossings = 0;
  for (let i = 1; i < n; i++) {
    if (values[i - 1] < mid !== values[i] < mid) crossings++;
  }
  const durationSec = (times[n - 1] - times[0]) / 1000;
  const freqHz = durationSec > 0 ? (crossings / 2) / durationSec : 0;
  const periodMs = freqHz > 0 ? 1000 / freqHz : 0;

  const toV = (c) => rawToVolts(c, gain, vref);
  const vpp = toV(hi) - toV(lo);

  let sq = 0;
  for (let i = 0; i < n; i++) {
    const v = toV(values[i]);
    sq += v * v;
  }
  const rms = Math.sqrt(sq / n);

  let high = 0;
  for (let i = 0; i < n; i++) if (values[i] > mid) high++;
  const duty = (high * 100) / n;

  const lo10 = lo + (hi - lo) * 0.1;
  const hi90 = lo + (hi - lo) * 0.9;
  let riseMs = null, fallMs = null;
  for (let i = 1; i < n && riseMs === null; i++) {
    if (values[i - 1] <= lo10 && values[i] >= lo10) {
      for (let j = i; j < n; j++) {
        if (values[j] >= hi90) { riseMs = times[j] - times[i]; break; }
      }
    }
  }
  for (let i = 1; i < n && fallMs === null; i++) {
    if (values[i - 1] >= hi90 && values[i] <= hi90) {
      for (let j = i; j < n; j++) {
        if (values[j] <= lo10) { fallMs = times[j] - times[i]; break; }
      }
    }
  }

  return {
    freqHz,
    periodMs,
    vpp,
    rms,
    mean: toV(mid),
    peak: toV(hi),
    trough: toV(lo),
    duty,
    riseMs,
    fallMs,
  };
}
