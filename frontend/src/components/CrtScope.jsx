import { useEffect, useRef } from "react";
import { triggeredWindow } from "../utils/trigger.js";
import { decimateMinMax } from "../utils/decimate.js";
import { computeMeasurements, rawToVolts } from "../utils/measurements.js";
import { createGameState, stepGame, drawGame, gameInput } from "../utils/dinoGame.js";
import { sfx } from "../utils/gameSound.js";
import "./CrtScope.css";

const CURSOR_HIT_PX = 14;
// Width/height of the draggable scale strips along the left and bottom edges.
const AXIS_ZONE_PX = 30;
// Pointer travel needed to advance one detent when dragging an axis.
const AXIS_STEP_PX = 26;

/* Scale is changed by dragging the axis edges, so the only button needed
   here is the one gesture can't express: getting back to a known state. */
function ResetIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1M3 4.5V10h5.5" />
    </svg>
  );
}

// Every colour the canvas draws with comes from CSS variables, so the scope
// follows the light/dark theme instead of hardcoding one palette. Read once
// per theme change rather than per frame — getComputedStyle is expensive.
function readPalette(el) {
  const s = getComputedStyle(el);
  const v = (name, fallback) => s.getPropertyValue(name).trim() || fallback;
  return {
    bg: v("--scope-bg", "#0b0e11"),
    grid: v("--scope-grid", "rgba(99,230,210,.10)"),
    axis: v("--scope-axis", "rgba(99,230,210,.22)"),
    label: v("--scope-label", "rgba(168,174,182,.55)"),
    trig: v("--scope-trig", "rgba(232,226,214,.35)"),
    cursorT: v("--cursor-t", "#e2c53f"),
    cursorV: v("--cursor-v", "#c77dff"),
    hot: v("--hot", "#e2603f"),
    channels: {
      ch1: { trace: v("--ch1", "#63e6d2"), glow: v("--ch1-glow", "rgba(99,230,210,.16)") },
      ch2: { trace: v("--ch2", "#e2603f"), glow: v("--ch2-glow", "rgba(226,96,63,.16)") },
      ch3: { trace: v("--ch3", "#d6a24c"), glow: v("--ch3-glow", "rgba(214,162,76,.16)") },
      ch4: { trace: v("--ch4", "#a8a4e6"), glow: v("--ch4-glow", "rgba(168,164,230,.16)") },
    },
  };
}

export default function CrtScope({
  config, status, getBuffer, display, onMeasurements, noSignal,
  cursorsEnabled, onCursorReadout, theme, paused, onZoom,
}) {
  const canvasRef = useRef(null);
  const rafRef = useRef(null);
  const lastMeasureRef = useRef(0);
  // Fractional (0-1) positions within the canvas box — kept in a ref so
  // dragging doesn't need to restart the render effect every frame.
  const cursorPosRef = useRef({ t: [0.3, 0.7], v: [0.3, 0.7] });
  const draggingRef = useRef(null); // "t0" | "t1" | "v0" | "v1" | null
  const axisDragRef = useRef(null); // { axis, originX, originY, steps } | null
  const gameStateRef = useRef(null);
  const lastFrameTsRef = useRef(null);

  // The draw loop reads its inputs through this ref rather than through the
  // effect's closure. Several of these props are fresh objects on every
  // render (`status`, `display`, the callbacks), so listing them as effect
  // deps tore the loop down and rebuilt it many times per second — and
  // since setup calls resize(), which reassigns canvas.width, every rebuild
  // wiped the bitmap faster than frames could paint it. Hence: mount once,
  // read the latest values here.
  const liveRef = useRef(null);
  liveRef.current = { config, status, getBuffer, display, onMeasurements, noSignal, cursorsEnabled, onCursorReadout, paused };

  const paletteRef = useRef(null);
  // Re-read on theme change (and on mount) rather than every frame.
  useEffect(() => {
    if (canvasRef.current) paletteRef.current = readPalette(canvasRef.current);
  }, [theme]);

  // While paused, the last drawn window is held here so the trace freezes
  // instead of the screen going blank or continuing to scroll.
  const frozenRef = useRef(null);

  useEffect(() => {
    const cv = canvasRef.current;
    const cx = cv.getContext("2d");

    function resize() {
      const r = cv.getBoundingClientRect();
      const d = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.round(r.width * d));
      const h = Math.max(1, Math.round(r.height * d));
      // Assigning width/height clears the canvas even when the value is
      // unchanged, so only touch them on a real size change.
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      cx.setTransform(d, 0, 0, d, 0, 0);
    }
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    function emitCursorReadout() {
      const { onCursorReadout, display, config } = liveRef.current;
      if (!onCursorReadout) return;
      const timeDivMs = display.timeDivMs;
      const trig = config?.trigger;
      const refCh = trig ? config.channels?.[trig.source] : null;
      const voltsDiv = refCh ? display.voltsDivByChannel[trig.source] || 1 : 1;

      const { t, v } = cursorPosRef.current;
      const t0 = (t[0] - 0.5) * 10 * timeDivMs;
      const t1 = (t[1] - 0.5) * 10 * timeDivMs;
      const v0 = (4 - v[0] * 8) * voltsDiv;
      const v1 = (4 - v[1] * 8) * voltsDiv;
      const dT = Math.abs(t1 - t0);

      onCursorReadout({
        dT, dV: Math.abs(v1 - v0), freq: dT > 0 ? 1000 / dT : 0, t0, t1, v0, v1,
      });
    }

    function frame(now) {
      rafRef.current = requestAnimationFrame(frame);
      const { config, status, getBuffer, display, onMeasurements, noSignal, cursorsEnabled, paused } = liveRef.current;
      const pal = paletteRef.current || readPalette(cv);
      const d = Math.min(window.devicePixelRatio || 1, 2);
      const w = cv.width / d;
      const h = cv.height / d;

      cx.clearRect(0, 0, w, h);
      cx.fillStyle = pal.bg;
      cx.fillRect(0, 0, w, h);

      if (noSignal) {
        if (!gameStateRef.current) gameStateRef.current = createGameState();
        const dtMs = lastFrameTsRef.current == null ? 16 : now - lastFrameTsRef.current;
        lastFrameTsRef.current = now;
        stepGame(gameStateRef.current, dtMs, w, h, sfx);
        drawGame(cx, gameStateRef.current, w, h, pal.channels.ch1.trace);
        cx.font = "9px 'IBM Plex Mono', monospace";
        cx.fillStyle = pal.hot;
        cx.fillText("NO SIGNAL", 6, 14);
        return;
      }
      lastFrameTsRef.current = null;

      // graticule
      const dx = w / 10, dy = h / 8;
      cx.strokeStyle = pal.grid;
      cx.lineWidth = 1;
      cx.beginPath();
      for (let i = 1; i < 10; i++) { cx.moveTo(i * dx, 0); cx.lineTo(i * dx, h); }
      for (let i = 1; i < 8; i++) { cx.moveTo(0, i * dy); cx.lineTo(w, i * dy); }
      cx.stroke();
      cx.strokeStyle = pal.axis;
      cx.beginPath();
      cx.moveTo(0, h / 2); cx.lineTo(w, h / 2);
      cx.moveTo(w / 2, 0); cx.lineTo(w / 2, h);
      cx.stroke();

      if (!config || !status) return;

      // ---- axis scale labels (volts down the centre, time along the bottom) ----
      const trig0 = config.trigger || { mode: "auto", level: 0, source: "ch1" };
      const refChCfg = config.channels?.[trig0.source];
      const refVoltsDiv = refChCfg ? display.voltsDivByChannel[trig0.source] || 1 : 1;

      cx.font = "8px 'IBM Plex Mono', monospace";
      cx.fillStyle = pal.label;

      // Label every Nth division, where N is whatever keeps neighbouring
      // labels from touching at the current canvas size. On a phone the
      // full set would run into each other.
      // Interior gridlines only: labels on the outermost lines sit half off
      // the canvas and collide with the readout overlay along the top edge.
      const vLabels = [];
      for (let i = 1; i <= 7; i++) if (i !== 4) vLabels.push([i, fmtVoltsAxis((4 - i) * refVoltsDiv)]);
      const tLabels = [];
      for (let i = 1; i <= 9; i++) if (i !== 5) tLabels.push([i, fmtTimeShort((i - 5) * display.timeDivMs)]);

      const widestT = tLabels.reduce((m, [, s]) => Math.max(m, cx.measureText(s).width), 0);
      const tStep = Math.max(1, Math.ceil((widestT + 10) / dx));
      const vStep = Math.max(1, Math.ceil(13 / dy));

      cx.textBaseline = "middle";
      cx.textAlign = "left";
      for (const [i, s] of vLabels) {
        if (Math.abs(i - 4) % vStep !== 0) continue;
        cx.fillText(s, 3, i * dy);
      }

      cx.textBaseline = "alphabetic";
      cx.textAlign = "center";
      for (const [i, s] of tLabels) {
        if (Math.abs(i - 5) % tStep !== 0) continue;
        // Keep the outermost labels fully inside the canvas.
        const x = Math.min(w - widestT / 2 - 2, Math.max(widestT / 2 + 2, i * dx));
        cx.fillText(s, x, h - 3);
      }
      cx.textAlign = "left";

      const rate = status.rate || 800;
      const totalWindowSec = (display.timeDivMs / 1000) * 10;
      const windowSamples = Math.max(4, Math.round(totalWindowSec * rate));

      const trig = trig0;
      const trigChCfg = refChCfg;
      const trigLevelRaw = trigChCfg ? (trig.level / 6.144) * trigChCfg.gain * 32767 : 0;

      let measured = null;

      // Pause holds the last acquired window instead of stopping the render
      // loop, so cursors, zoom and the graticule all stay interactive on a
      // frozen trace — the way HOLD works on a real scope.
      if (!paused) frozenRef.current = null;
      const frozen = frozenRef.current;
      const capture = paused && !frozen ? {} : null;

      for (const [chId, chCfg] of Object.entries(config.channels || {})) {
        if (!chCfg.enabled) continue;

        let values, times;
        if (frozen) {
          if (!frozen[chId]) continue;
          ({ values, times } = frozen[chId]);
        } else {
          const buf = getBuffer(chId);
          const { values: rawVals, times: rawTimes } = buf.last(windowSamples * 2);
          if (rawVals.length < 4) continue;

          const useTriggering = chId === trig.source && trig.mode !== "none";
          ({ values, times } = useTriggering
            ? triggeredWindow(rawVals, rawTimes, windowSamples, trig.mode, trigLevelRaw)
            : { values: rawVals.slice(-windowSamples), times: rawTimes.slice(-windowSamples) });
          if (capture) capture[chId] = { values, times };
        }

        const voltsDiv = display.voltsDivByChannel[chId] || 1;
        const gain = chCfg.gain || 1;
        const pxPerVolt = (h / 8) / voltsDiv;
        const clamp = h / 2 - 2;

        const volts = values.map((v) => rawToVolts(v, gain));
        const { values: dv } = decimateMinMax(volts, times, Math.floor(w));

        const colors = pal.channels[chId] || pal.channels.ch1;
        const n = dv.length;
        if (n > 1) {
          cx.beginPath();
          for (let i = 0; i < n; i++) {
            const px = (i / (n - 1)) * w;
            const py = h / 2 - Math.max(-clamp, Math.min(clamp, dv[i] * pxPerVolt));
            if (i === 0) cx.moveTo(px, py);
            else cx.lineTo(px, py);
          }
          cx.strokeStyle = colors.glow; cx.lineWidth = 5; cx.stroke();
          cx.strokeStyle = colors.trace; cx.lineWidth = 1.6; cx.stroke();
        }

        if (chId === trig.source && trig.mode !== "none") {
          const ty = h / 2 - Math.max(-clamp, Math.min(clamp, trig.level * pxPerVolt));
          cx.setLineDash([4, 4]);
          cx.strokeStyle = pal.trig;
          cx.lineWidth = 1;
          cx.beginPath(); cx.moveTo(0, ty); cx.lineTo(w, ty); cx.stroke();
          cx.setLineDash([]);
        }

        if (chId === trig.source) {
          const now2 = performance.now();
          if (now2 - lastMeasureRef.current > 250) {
            measured = computeMeasurements(values, times, { gain, vref: 6.144 });
          }
        }
      }

      if (capture && Object.keys(capture).length) frozenRef.current = capture;

      if (measured) {
        lastMeasureRef.current = performance.now();
        onMeasurements?.(measured);
      }

      // ---- cursors ----
      if (cursorsEnabled) {
        const { t, v } = cursorPosRef.current;
        cx.setLineDash([6, 4]);
        cx.lineWidth = 1;
        cx.strokeStyle = pal.cursorT;
        for (const f of t) {
          const px = f * w;
          cx.beginPath(); cx.moveTo(px, 0); cx.lineTo(px, h); cx.stroke();
        }
        cx.strokeStyle = pal.cursorV;
        for (const f of v) {
          const py = f * h;
          cx.beginPath(); cx.moveTo(0, py); cx.lineTo(w, py); cx.stroke();
        }
        cx.setLineDash([]);

        cx.fillStyle = T_CURSOR_COLOR;
        for (const f of t) cx.fillRect(f * w - 3, 2, 6, 6);
        cx.fillStyle = V_CURSOR_COLOR;
        for (const f of v) cx.fillRect(2, f * h - 3, 6, 6);
      }

      if (cursorsEnabled) emitCursorReadout();
    }

    rafRef.current = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafRef.current);
      ro.disconnect();
    };
  }, []); // mount once — live values come from liveRef

  // Keyboard control for the no-signal game. Only bound while the game is
  // actually on screen, and ignored while the user is typing somewhere.
  useEffect(() => {
    if (!noSignal) return undefined;

    const isTyping = () => {
      const el = document.activeElement;
      return el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
    };

    const onKeyDown = (e) => {
      if (isTyping()) return;
      const g = gameStateRef.current;
      if (!g) return;
      if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") {
        gameInput(g, "jump", sfx);
        e.preventDefault(); // stop Space scrolling the page
      } else if (e.code === "ArrowDown" || e.code === "KeyS") {
        gameInput(g, "duckStart", sfx);
        e.preventDefault();
      }
    };
    const onKeyUp = (e) => {
      if (e.code === "ArrowDown" || e.code === "KeyS") {
        const g = gameStateRef.current;
        if (g) gameInput(g, "duckEnd", sfx);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, [noSignal]);

  const pointerFrac = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    return {
      x: (e.clientX - rect.left) / rect.width,
      y: (e.clientY - rect.top) / rect.height,
      w: rect.width,
      h: rect.height,
    };
  };

  // Which edge strip, if any, a point falls in. Used both for the drag
  // gesture and for showing a resize cursor on hover.
  const axisZoneAt = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (y > rect.height - AXIS_ZONE_PX) return "time";
    if (x < AXIS_ZONE_PX) return "volts";
    return null;
  };

  const handlePointerDown = (e) => {
    if (!noSignal && onZoom && !cursorsEnabled) {
      const zone = axisZoneAt(e);
      if (zone) {
        // Drag along an axis to change its scale, like grabbing the ruler.
        axisDragRef.current = { axis: zone, originX: e.clientX, originY: e.clientY, steps: 0 };
        canvasRef.current.setPointerCapture(e.pointerId);
        e.preventDefault();
        return;
      }
    }
    if (noSignal) {
      // Tapping the tube plays the game; also the gesture that unlocks audio.
      if (gameStateRef.current) gameInput(gameStateRef.current, "jump", sfx);
      e.preventDefault();
      return;
    }
    if (!cursorsEnabled) return;
    const { x, y, w, h } = pointerFrac(e);
    const { t, v } = cursorPosRef.current;
    const candidates = [
      { key: "t0", dist: Math.abs(x * w - t[0] * w) },
      { key: "t1", dist: Math.abs(x * w - t[1] * w) },
      { key: "v0", dist: Math.abs(y * h - v[0] * h) },
      { key: "v1", dist: Math.abs(y * h - v[1] * h) },
    ].sort((a, b) => a.dist - b.dist);

    if (candidates[0].dist <= CURSOR_HIT_PX) {
      draggingRef.current = candidates[0].key;
      canvasRef.current.setPointerCapture(e.pointerId);
      e.preventDefault();
    }
  };

  const handlePointerMove = (e) => {
    const drag = axisDragRef.current;
    if (drag) {
      // Vertical axis: drag up to zoom in. Horizontal axis: drag right to
      // zoom in. Both "stretch the trace in the direction you pull".
      const travel = drag.axis === "volts" ? drag.originY - e.clientY : e.clientX - drag.originX;
      const wanted = Math.trunc(travel / AXIS_STEP_PX);
      if (wanted !== drag.steps) {
        onZoom?.(drag.axis, wanted > drag.steps ? -1 : 1);
        drag.steps = wanted;
      }
      e.preventDefault();
      return;
    }

    if (!draggingRef.current) {
      // Hover affordance for the edge strips.
      if (!noSignal && onZoom && !cursorsEnabled && canvasRef.current) {
        const zone = axisZoneAt(e);
        canvasRef.current.style.cursor = zone === "volts" ? "ns-resize" : zone === "time" ? "ew-resize" : "";
      }
      return;
    }
    const { x, y } = pointerFrac(e);
    const key = draggingRef.current;
    const clamped = Math.max(0, Math.min(1, key[0] === "t" ? x : y));
    const idx = Number(key[1]);
    const { t, v } = cursorPosRef.current;
    if (key[0] === "t") cursorPosRef.current = { t: t.map((val, i) => (i === idx ? clamped : val)), v };
    else cursorPosRef.current = { t, v: v.map((val, i) => (i === idx ? clamped : val)) };
    e.preventDefault();
  };

  const handlePointerUp = (e) => {
    if (axisDragRef.current) {
      canvasRef.current.releasePointerCapture(e.pointerId);
      axisDragRef.current = null;
      return;
    }
    if (draggingRef.current) {
      canvasRef.current.releasePointerCapture(e.pointerId);
      draggingRef.current = null;
    }
  };

  return (
    <div className="crt">
      <canvas
        ref={canvasRef}
        aria-label={noSignal ? "No signal — runner game" : "Live oscilloscope trace"}
        className={noSignal ? "game-on" : cursorsEnabled ? "cursors-on" : ""}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      />
      {!noSignal && (
        <>
          <div className="readout">
            <div className="ro-l">
              {Object.entries(config?.channels || {})
                .filter(([, c]) => c.enabled)
                .map(([id]) => `${id.toUpperCase()} ${fmtVoltsDiv(display.voltsDivByChannel[id] || 1)}/div`)
                .join("   ")}
            </div>
            <div className="ro-r">{fmtTimeShort(display.timeDivMs)}/div</div>
          </div>

          {paused && <div className="scope-badge paused">Paused</div>}

          {onZoom && (
            <button
              type="button"
              className="zoom-reset"
              onClick={() => onZoom("reset")}
              aria-label="Reset zoom"
              title="Reset zoom — drag the left edge for volts/div, the bottom edge for time/div"
            >
              <ResetIcon />
            </button>
          )}
        </>
      )}
    </div>
  );
}

function fmtVoltsDiv(v) {
  if (v < 1) return `${(v * 1000).toFixed(0)} mV`;
  return `${v.toFixed(v < 10 ? 2 : 0)} V`;
}

// Axis ticks: compact, and in mV once the scale is fine enough that volts
// would be all leading zeros.
function fmtVoltsAxis(v) {
  const abs = Math.abs(v);
  if (abs === 0) return "0";
  if (abs < 1) return `${(v * 1000).toFixed(0)}m`;
  return v.toFixed(abs < 10 ? 2 : 1);
}

function fmtTimeShort(ms) {
  const abs = Math.abs(ms);
  if (abs >= 1000) return `${(ms / 1000).toFixed(1)}s`;
  if (abs > 0 && abs < 1) return `${(ms * 1000).toFixed(0)}µs`;
  return `${ms.toFixed(1)}ms`;
}
