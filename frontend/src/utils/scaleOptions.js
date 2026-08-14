// Vertical zoom. Fine steps at the bottom for small signals, coarse ones at
// the top so a waveform that overflows the screen can be pulled back into
// view — the ADC's full ±6.144 V fits inside two divisions at 5 V/div.
export const VOLTS_DIV = [
  0.005, 0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10,
];

// Horizontal zoom, in ms per division (10 divisions across the screen).
// Capped at 1000 ms/div because the client-side ring buffer holds 12 s —
// beyond that there simply isn't history to display.
export const TIME_DIV_MS = [
  1, 2, 5, 10, 20, 30, 50, 75, 100, 150, 200, 300, 500, 750, 1000,
];

export const GAIN_OPTIONS = [1, 10, 100];
export const WAVEFORMS = ["sine", "square", "tri", "pwm"];
export const CHANNEL_IDS = ["ch1", "ch2", "ch3", "ch4"];

// Shared by the zoom buttons and the sliders so both move through exactly
// the same detents.
export function stepIndex(arr, current, delta) {
  let idx = 0;
  let best = Infinity;
  arr.forEach((v, i) => {
    const d = Math.abs(v - current);
    if (d < best) { best = d; idx = i; }
  });
  return Math.max(0, Math.min(arr.length - 1, idx + delta));
}
