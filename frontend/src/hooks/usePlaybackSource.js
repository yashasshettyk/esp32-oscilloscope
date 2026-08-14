import { useCallback, useEffect, useRef, useState } from "react";

// Replays a saved recording through the same getBuffer(id).last(n) shape
// the live scope uses, so CrtScope can render playback data without any
// changes — only what App.jsx passes it differs.
export function usePlaybackSource(recording) {
  const [playing, setPlaying] = useState(false);
  const [positionSamples, setPositionSamples] = useState(0);
  const playheadRef = useRef(0);
  const lastTsRef = useRef(null);
  const rafRef = useRef(null);

  const totalSamples = recording?.samples?.t?.length || 0;
  const rate = recording?.sampleRate || 800;

  useEffect(() => {
    playheadRef.current = 0;
    lastTsRef.current = null;
    setPositionSamples(0);
    setPlaying(false);
  }, [recording?.id]);

  useEffect(() => {
    if (!playing || !recording) return undefined;

    function frame(ts) {
      if (lastTsRef.current == null) lastTsRef.current = ts;
      const dtSec = (ts - lastTsRef.current) / 1000;
      lastTsRef.current = ts;

      playheadRef.current = Math.min(totalSamples, playheadRef.current + dtSec * rate);
      setPositionSamples(Math.floor(playheadRef.current));

      if (playheadRef.current >= totalSamples) {
        setPlaying(false);
        return;
      }
      rafRef.current = requestAnimationFrame(frame);
    }
    rafRef.current = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafRef.current);
  }, [playing, recording, totalSamples, rate]);

  const play = useCallback(() => {
    if (playheadRef.current >= totalSamples) playheadRef.current = 0;
    lastTsRef.current = null;
    setPlaying(true);
  }, [totalSamples]);

  const pause = useCallback(() => setPlaying(false), []);

  const restart = useCallback(() => {
    playheadRef.current = 0;
    lastTsRef.current = null;
    setPositionSamples(0);
  }, []);

  // Jump to an arbitrary sample position — used by the scrubber. Works the
  // same whether playback is currently running or paused: the rAF loop (if
  // active) just continues advancing from the new position next frame.
  const seek = useCallback(
    (samplePos) => {
      const clamped = Math.max(0, Math.min(totalSamples, Math.floor(samplePos)));
      playheadRef.current = clamped;
      lastTsRef.current = null;
      setPositionSamples(clamped);
    },
    [totalSamples]
  );

  const getBuffer = useCallback(
    (channelId) => ({
      last(n) {
        if (!recording) return { values: [], times: [] };
        const arr = recording.samples.channels[channelId];
        const tArr = recording.samples.t;
        if (!arr) return { values: [], times: [] };
        const end = Math.max(0, Math.floor(playheadRef.current));
        const start = Math.max(0, end - n);
        return { values: arr.slice(start, end), times: tArr.slice(start, end) };
      },
    }),
    [recording]
  );

  return { playing, play, pause, restart, seek, positionSamples, totalSamples, rate, getBuffer };
}
