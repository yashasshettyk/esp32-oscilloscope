import "./MeasurementBar.css";

function fmtFreq(hz) {
  if (!hz) return "—";
  return hz >= 1000 ? `${(hz / 1000).toFixed(2)} kHz` : `${hz.toFixed(1)} Hz`;
}
function fmtTime(ms) {
  if (ms === null || ms === undefined) return "—";
  return ms >= 1 ? `${ms.toFixed(2)} ms` : `${(ms * 1000).toFixed(0)} µs`;
}
function fmtV(v) {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return `${v.toFixed(3)} V`;
}

export default function MeasurementBar({ measurements }) {
  const m = measurements || {};
  const items = [
    ["FREQ", fmtFreq(m.freqHz)],
    ["PERIOD", fmtTime(m.periodMs)],
    ["VPP", fmtV(m.vpp)],
    ["RMS", fmtV(m.rms)],
    ["MEAN", fmtV(m.mean)],
    ["PEAK", fmtV(m.peak)],
    ["DUTY", m.duty !== undefined ? `${m.duty.toFixed(1)} %` : "—"],
    ["RISE", fmtTime(m.riseMs)],
    ["FALL", fmtTime(m.fallMs)],
  ];
  return (
    <div className="measure-bar">
      {items.map(([k, v]) => (
        <div key={k} className="measure-cell">
          <div className="k">{k}</div>
          <div className="v">{v}</div>
        </div>
      ))}
    </div>
  );
}
