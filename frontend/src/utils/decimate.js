// Min/max decimation so the canvas never has to walk more points than it
// has pixels for — keeps rendering smooth even with a large time/div window.
export function decimateMinMax(values, times, targetPoints) {
  const n = values.length;
  if (n <= targetPoints * 2) return { values, times };

  const bucketSize = n / targetPoints;
  const outValues = [];
  const outTimes = [];
  for (let b = 0; b < targetPoints; b++) {
    const start = Math.floor(b * bucketSize);
    const end = Math.min(n, Math.floor((b + 1) * bucketSize));
    if (end <= start) continue;
    let mn = Infinity, mx = -Infinity, mnT = times[start], mxT = times[start];
    for (let i = start; i < end; i++) {
      const v = values[i];
      if (v < mn) { mn = v; mnT = times[i]; }
      if (v > mx) { mx = v; mxT = times[i]; }
    }
    if (mnT <= mxT) { outValues.push(mn, mx); outTimes.push(mnT, mxT); }
    else { outValues.push(mx, mn); outTimes.push(mxT, mnT); }
  }
  return { values: outValues, times: outTimes };
}
