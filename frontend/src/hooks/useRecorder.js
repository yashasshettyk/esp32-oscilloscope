import { useEffect, useRef, useState, useCallback } from "react";

// Captures full-resolution samples (not the display window) while active,
// by tapping the raw chunk stream directly. Stop() hands back everything
// needed for POST /api/recordings.
export function useRecorder(subscribe) {
  const recordingRef = useRef(false);
  const dataRef = useRef({ t: [], channels: {}, primary: "ch1" });
  const startedAtRef = useRef(null);
  const [recording, setRecording] = useState(false);
  const [pointCount, setPointCount] = useState(0);

  useEffect(() => {
    return subscribe((msg) => {
      if (!recordingRef.current) return;
      const arr = dataRef.current.channels[msg.channel] || (dataRef.current.channels[msg.channel] = []);
      for (let i = 0; i < msg.samples.length; i++) arr.push(msg.samples[i]);
      if (msg.channel === dataRef.current.primary) {
        const dtMs = msg.dt * 1000;
        for (let i = 0; i < msg.samples.length; i++) dataRef.current.t.push(msg.t0 + i * dtMs);
        setPointCount(dataRef.current.t.length);
      }
    });
  }, [subscribe]);

  const start = useCallback((primaryChannel) => {
    dataRef.current = { t: [], channels: {}, primary: primaryChannel };
    startedAtRef.current = Date.now();
    recordingRef.current = true;
    setPointCount(0);
    setRecording(true);
  }, []);

  const stop = useCallback(() => {
    recordingRef.current = false;
    setRecording(false);
    const durationMs = Date.now() - (startedAtRef.current || Date.now());
    return { durationMs, samples: { t: dataRef.current.t, channels: dataRef.current.channels } };
  }, []);

  return { recording, pointCount, start, stop };
}
