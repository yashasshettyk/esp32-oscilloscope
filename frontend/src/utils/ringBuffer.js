// Fixed-capacity circular buffer of raw ADC counts, with monotonic
// per-sample timestamps (ms). Lets the scope always read "the last N
// samples" in O(N) without ever reallocating on the hot ingest path.
export class RingBuffer {
  constructor(capacity) {
    this.capacity = capacity;
    this.values = new Float64Array(capacity);
    this.times = new Float64Array(capacity); // ms
    this.writeIndex = 0;
    this.filled = false;
    this.totalWritten = 0;
    this.dt = 1 / 800; // seconds between samples, updated from incoming chunks
  }

  push(samples, t0Ms, dtSec) {
    this.dt = dtSec || this.dt;
    const dtMs = this.dt * 1000;
    for (let i = 0; i < samples.length; i++) {
      this.values[this.writeIndex] = samples[i];
      this.times[this.writeIndex] = t0Ms + i * dtMs;
      this.writeIndex = (this.writeIndex + 1) % this.capacity;
      if (this.writeIndex === 0) this.filled = true;
    }
    this.totalWritten += samples.length;
  }

  size() {
    return this.filled ? this.capacity : this.writeIndex;
  }

  // Returns the last `n` samples in chronological order as plain arrays.
  last(n) {
    const count = Math.min(n, this.size());
    const values = new Array(count);
    const times = new Array(count);
    let idx = (this.writeIndex - count + this.capacity) % this.capacity;
    for (let i = 0; i < count; i++) {
      values[i] = this.values[idx];
      times[i] = this.times[idx];
      idx = (idx + 1) % this.capacity;
    }
    return { values, times };
  }
}
