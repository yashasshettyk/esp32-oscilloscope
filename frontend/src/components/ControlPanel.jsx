import { useState } from "react";
import { VOLTS_DIV, TIME_DIV_MS, GAIN_OPTIONS, WAVEFORMS, CHANNEL_IDS } from "../utils/scaleOptions.js";
import "./ControlPanel.css";

const CH_COLOR = { ch1: "#63e6d2", ch2: "#e2603f", ch3: "#d6a24c", ch4: "#a8a4e6" };

// A sampled sine only looks like a sine if there are enough points per
// cycle to draw the curve. Surfacing that number turns "why is my sine
// jagged?" into something you can see and reason about, instead of it
// looking like a rendering bug.
function SamplesPerCycle({ freqHz, rate }) {
  const spc = freqHz > 0 ? rate / freqHz : Infinity;
  const level = spc >= 20 ? "good" : spc >= 8 ? "warn" : "bad";
  const note =
    level === "good"
      ? "smooth curve"
      : level === "warn"
      ? "visibly segmented"
      : "aliasing — shape is unreliable";
  return (
    <p className={`spc-hint spc-${level}`}>
      {Number.isFinite(spc) ? spc.toFixed(1) : "∞"} samples/cycle at {rate} SPS — {note}
    </p>
  );
}

// The scale range now spans 5 mV/div to 10 V/div and 1 ms/div to 1 s/div,
// so fixed decimals no longer read well at both ends.
function fmtVoltsDiv(v) {
  return v < 1 ? `${(v * 1000).toFixed(0)} mV` : `${v.toFixed(v < 10 ? 2 : 0)} V`;
}
function fmtTimeDiv(ms) {
  return ms >= 1000 ? `${(ms / 1000).toFixed(2)} s` : `${ms} ms`;
}

function closestIndex(arr, val) {
  let best = 0, bestDiff = Infinity;
  arr.forEach((v, i) => { const diff = Math.abs(v - val); if (diff < bestDiff) { bestDiff = diff; best = i; } });
  return best;
}

export default function ControlPanel({ config, status, updateConfig, display, setDisplay, recorder, recordingName, setRecordingName, cursorsEnabled, setCursorsEnabled, paused, setPaused, onRecord, onStop }) {
  const [activeCh, setActiveCh] = useState("ch1");
  if (!config) return <div className="controls card">Connecting…</div>;

  const chCfg = config.channels[activeCh];
  const isSimulated = status?.source === "simulated";
  const enabledChannels = CHANNEL_IDS.filter((id) => config.channels[id].enabled);

  const setCh = (patch) => updateConfig({ channels: { [activeCh]: patch } });
  const setVoltsDiv = (v) => setDisplay((d) => ({ ...d, voltsDivByChannel: { ...d.voltsDivByChannel, [activeCh]: v } }));

  return (
    <div className="controls">
      <div className="ch-tabs" role="tablist" aria-label="Channel">
        {CHANNEL_IDS.map((id) => (
          <button
            key={id}
            role="tab"
            aria-selected={activeCh === id}
            className={`ch-tab ${activeCh === id ? "on" : ""} ${config.channels[id].enabled ? "enabled" : ""}`}
            style={{ "--ch-color": CH_COLOR[id] }}
            onClick={() => setActiveCh(id)}
          >
            <i className="dot" />
            {id.toUpperCase()}
          </button>
        ))}
      </div>

      <div className="ctl">
        <label className="row-label">
          <input
            type="checkbox"
            checked={chCfg.enabled}
            onChange={(e) => setCh({ enabled: e.target.checked })}
          />
          <span>{activeCh.toUpperCase()} enabled</span>
        </label>
      </div>

      <div className="ctl">
        <div className="ctl-top"><label>Volts / div</label><output>{fmtVoltsDiv(display.voltsDivByChannel[activeCh] || 1)}</output></div>
        <input
          type="range" min="0" max={VOLTS_DIV.length - 1} step="1"
          value={closestIndex(VOLTS_DIV, display.voltsDivByChannel[activeCh] || 1)}
          onChange={(e) => setVoltsDiv(VOLTS_DIV[+e.target.value])}
          style={{ "--fill": `${(closestIndex(VOLTS_DIV, display.voltsDivByChannel[activeCh] || 1) / (VOLTS_DIV.length - 1)) * 100}%` }}
        />
      </div>

      <div className="ctl">
        <div className="ctl-top"><label>Gain</label><output>&times;{chCfg.gain}</output></div>
        <div className="seg">
          {GAIN_OPTIONS.map((g) => (
            <button key={g} className={chCfg.gain === g ? "on" : ""} onClick={() => setCh({ gain: g })}>&times;{g}</button>
          ))}
        </div>
      </div>

      <div className="ctl">
        <div className="ctl-top"><label>Coupling</label></div>
        <div className="seg">
          {["DC", "AC"].map((c) => (
            <button key={c} className={chCfg.coupling === c ? "on" : ""} onClick={() => setCh({ coupling: c })}>{c}</button>
          ))}
        </div>
      </div>

      {isSimulated && (
        <div className="ctl siggen">
          <h4>Signal generator (simulated input)</h4>
          <div className="wavepick" role="group" aria-label="Waveform">
            {WAVEFORMS.map((w) => (
              <button key={w} aria-pressed={chCfg.waveform === w} onClick={() => setCh({ waveform: w })}>{w}</button>
            ))}
          </div>
          <div className="ctl-top"><label>Frequency</label><output>{chCfg.freqHz} Hz</output></div>
          <input type="range" min="1" max="300" step="1" value={chCfg.freqHz}
            onChange={(e) => setCh({ freqHz: +e.target.value })}
            style={{ "--fill": `${(chCfg.freqHz / 300) * 100}%` }} />
          <SamplesPerCycle freqHz={chCfg.freqHz} rate={status?.rate || 800} />
          <div className="ctl-top"><label>Amplitude</label><output>{chCfg.amplitudeV.toFixed(2)} V</output></div>
          <input type="range" min="0" max="6" step="0.05" value={chCfg.amplitudeV}
            onChange={(e) => setCh({ amplitudeV: +e.target.value })}
            style={{ "--fill": `${(chCfg.amplitudeV / 6) * 100}%` }} />
          <div className="ctl-top"><label>Noise</label><output>{chCfg.noise}</output></div>
          <input type="range" min="0" max="100" step="1" value={chCfg.noise}
            onChange={(e) => setCh({ noise: +e.target.value })}
            style={{ "--fill": `${chCfg.noise}%` }} />
          {chCfg.waveform === "pwm" && (
            <>
              <div className="ctl-top"><label>Duty</label><output>{chCfg.dutyPercent}%</output></div>
              <input type="range" min="1" max="99" step="1" value={chCfg.dutyPercent}
                onChange={(e) => setCh({ dutyPercent: +e.target.value })}
                style={{ "--fill": `${chCfg.dutyPercent}%` }} />
            </>
          )}
        </div>
      )}

      <div className="ctl divider" />

      <div className="ctl">
        <div className="ctl-top"><label>Time / div</label><output>{fmtTimeDiv(display.timeDivMs)}</output></div>
        <input
          type="range" min="0" max={TIME_DIV_MS.length - 1} step="1"
          value={closestIndex(TIME_DIV_MS, display.timeDivMs)}
          onChange={(e) => setDisplay((d) => ({ ...d, timeDivMs: TIME_DIV_MS[+e.target.value] }))}
          style={{ "--fill": `${(closestIndex(TIME_DIV_MS, display.timeDivMs) / (TIME_DIV_MS.length - 1)) * 100}%` }}
        />
      </div>

      <div className="ctl">
        <div className="ctl-top"><label>Trigger</label></div>
        <div className="seg">
          {["auto", "rising", "falling", "none"].map((m) => (
            <button key={m} className={config.trigger.mode === m ? "on" : ""}
              onClick={() => updateConfig({ trigger: { mode: m } })}>{m}</button>
          ))}
        </div>
        <div className="ctl-top" style={{ marginTop: 10 }}><label>Level</label><output>{config.trigger.level.toFixed(2)} V</output></div>
        <input type="range" min="-5" max="5" step="0.05" value={config.trigger.level}
          onChange={(e) => updateConfig({ trigger: { level: +e.target.value } })}
          style={{ "--fill": `${((config.trigger.level + 5) / 10) * 100}%` }} />
        <div className="ctl-top" style={{ marginTop: 10 }}><label>Source</label></div>
        <select value={config.trigger.source} onChange={(e) => updateConfig({ trigger: { source: e.target.value } })}>
          {CHANNEL_IDS.map((id) => <option key={id} value={id}>{id.toUpperCase()}</option>)}
        </select>
      </div>

      <div className="ctl">
        <div className="ctl-top"><label>Acquisition</label></div>
        <div className="seg">
          <button className={!paused ? "on" : ""} onClick={() => setPaused(false)}>Run</button>
          <button className={paused ? "on" : ""} onClick={() => setPaused(true)}>Pause</button>
        </div>
      </div>

      <div className="ctl">
        <div className="ctl-top"><label>Cursors</label></div>
        <div className="seg">
          <button className={!cursorsEnabled ? "on" : ""} onClick={() => setCursorsEnabled(false)}>Off</button>
          <button className={cursorsEnabled ? "on" : ""} onClick={() => setCursorsEnabled(true)}>Measure</button>
        </div>
      </div>

      <div className="ctl">
        <div className="ctl-top"><label>Recording name</label></div>
        <input
          type="text"
          className="name-input"
          value={recordingName}
          placeholder="Capture name…"
          disabled={recorder.recording}
          onChange={(e) => setRecordingName(e.target.value)}
        />
      </div>

      <div className="ctl record-row">
        {!recorder.recording ? (
          <button className="record-btn" onClick={onRecord} disabled={enabledChannels.length === 0}>Record</button>
        ) : (
          <button className="record-btn stop" onClick={onStop}>Stop · {recorder.pointCount.toLocaleString()} pts</button>
        )}
      </div>
    </div>
  );
}
