import "./PlaybackPanel.css";

function fmtSec(s) {
  if (!Number.isFinite(s)) return "0.0s";
  return `${s.toFixed(1)}s`;
}

export default function PlaybackPanel({ recording, playback, onExit }) {
  const { playing, play, pause, restart, seek, positionSamples, totalSamples, rate } = playback;
  const posSec = positionSamples / rate;
  const totalSec = totalSamples / rate;
  const pct = totalSamples ? Math.min(100, (positionSamples / totalSamples) * 100) : 0;
  const chIds = Object.keys(recording.channels || {});

  return (
    <div className="controls playback-panel">
      <div className="pb-badge">
        <i className="dot" />
        Playback
      </div>
      <h3 className="pb-name">{recording.name}</h3>

      <input
        type="range"
        className="pb-seek"
        min={0}
        max={Math.max(totalSamples, 1)}
        step={1}
        value={positionSamples}
        onChange={(e) => seek(Number(e.target.value))}
        style={{ "--fill": `${pct}%` }}
        aria-label="Playback position"
      />
      <div className="pb-time">
        <span>{fmtSec(posSec)}</span>
        <span>{fmtSec(totalSec)}</span>
      </div>

      <div className="pb-buttons">
        <button onClick={restart}>Restart</button>
        {playing ? (
          <button className="pb-play" onClick={pause}>Pause</button>
        ) : (
          <button className="pb-play" onClick={play}>Play</button>
        )}
      </div>

      <dl className="pb-meta">
        <div className="spec"><dt>Channels</dt><dd>{chIds.map((c) => c.toUpperCase()).join(", ") || "—"}</dd></div>
        <div className="spec"><dt>Sample rate</dt><dd>{recording.sampleRate} SPS</dd></div>
        <div className="spec"><dt>Points</dt><dd>{recording.pointCount?.toLocaleString() ?? totalSamples.toLocaleString()}</dd></div>
        {recording.measurements?.freqHz ? (
          <div className="spec"><dt>Frequency</dt><dd className="good">{recording.measurements.freqHz.toFixed(1)} Hz</dd></div>
        ) : null}
      </dl>

      <button className="record-btn pb-exit" onClick={onExit}>Exit playback</button>
    </div>
  );
}
