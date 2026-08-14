// Software triggering over an already-captured buffer: find the sample
// index where the signal crosses `levelRaw` in the requested direction.
export function findTriggerIndex(values, mode, levelRaw) {
  if (mode === "none") return null;
  const n = values.length;
  for (let i = 1; i < n; i++) {
    const prev = values[i - 1];
    const cur = values[i];
    if (mode === "falling") {
      if (prev >= levelRaw && cur < levelRaw) return i;
    } else {
      // rising or auto
      if (prev <= levelRaw && cur > levelRaw) return i;
    }
  }
  return null;
}

// Picks the display window: if a trigger point is found, align it near the
// left third of the screen (standard scope pretrigger framing); otherwise
// free-run on the most recent samples, same as a real scope's "auto" mode.
export function triggeredWindow(values, times, windowSize, mode, levelRaw) {
  const n = values.length;
  if (n <= windowSize) return { values, times, triggerIndex: null };

  if (mode === "none") {
    return { values: values.slice(n - windowSize), times: times.slice(n - windowSize), triggerIndex: null };
  }

  const searchStart = Math.max(1, n - windowSize * 2);
  const searchSlice = values.slice(searchStart);
  const idx = findTriggerIndex(searchSlice, mode, levelRaw);

  if (idx === null) {
    return { values: values.slice(n - windowSize), times: times.slice(n - windowSize), triggerIndex: null };
  }

  const absoluteIdx = searchStart + idx;
  const pretrigger = Math.floor(windowSize * 0.2);
  let start = absoluteIdx - pretrigger;
  if (start < 0) start = 0;
  if (start + windowSize > n) start = n - windowSize;

  return {
    values: values.slice(start, start + windowSize),
    times: times.slice(start, start + windowSize),
    triggerIndex: absoluteIdx - start,
  };
}
