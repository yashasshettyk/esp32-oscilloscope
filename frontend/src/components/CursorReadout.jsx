import "./MeasurementBar.css";
import "./CursorReadout.css";

function fmtTime(ms) {
  if (!Number.isFinite(ms)) return "—";
  const abs = Math.abs(ms);
  if (abs >= 1000) return `${(ms / 1000).toFixed(3)} s`;
  if (abs > 0 && abs < 1) return `${(ms * 1000).toFixed(1)} µs`;
  return `${ms.toFixed(3)} ms`;
}
function fmtFreq(hz) {
  if (!hz || !Number.isFinite(hz)) return "—";
  return hz >= 1000 ? `${(hz / 1000).toFixed(3)} kHz` : `${hz.toFixed(2)} Hz`;
}

export default function CursorReadout({ readout }) {
  const r = readout || {};
  const items = [
    ["Δt", fmtTime(r.dT)],
    ["1/Δt", fmtFreq(r.freq)],
    ["Δv", r.dV !== undefined ? `${r.dV.toFixed(3)} V` : "—"],
  ];
  return (
    <div className="cursor-readout">
      <div className="cr-legend">
        <span><i className="dot t" /> Time cursors</span>
        <span><i className="dot v" /> Voltage cursors</span>
      </div>
      <div className="measure-bar cr-bar">
        {items.map(([k, v]) => (
          <div key={k} className="measure-cell">
            <div className="k">{k}</div>
            <div className="v">{v}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
