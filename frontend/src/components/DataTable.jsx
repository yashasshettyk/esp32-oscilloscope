import { Fragment, useMemo, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { rawToVolts } from "../utils/measurements.js";
import "./DataTable.css";

function toCsv(rows, chIds) {
  const header = ["index", "t_ms", ...chIds.flatMap((c) => [`${c}_raw`, `${c}_volts`])];
  const lines = [header.join(",")];
  for (const r of rows) {
    const cells = [r.i, r.t.toFixed(3)];
    for (const c of chIds) {
      cells.push(r.raw[c] ?? "", r.volts[c] !== undefined && r.volts[c] !== null ? r.volts[c].toFixed(5) : "");
    }
    lines.push(cells.join(","));
  }
  return lines.join("\n");
}

function downloadText(text, filename, mime = "text/csv") {
  const url = URL.createObjectURL(new Blob([text], { type: mime }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function DataTable({ data, channelConfigs, title }) {
  const parentRef = useRef(null);
  const chIds = useMemo(() => Object.keys(data?.channels || {}), [data]);

  // Header and every row share the same --dt-cols count so their columns
  // can never drift out of alignment; the actual pixel widths are defined
  // in CSS (with a tighter breakpoint for mobile) rather than inline, so
  // the table can shrink to fit a phone screen without horizontal scroll.
  const colStyle = useMemo(() => ({ "--dt-cols": Math.max(chIds.length, 1) * 2 }), [chIds.length]);

  const rows = useMemo(() => {
    if (!data || !data.t) return [];
    const n = data.t.length;
    // Timestamps arrive as device uptime (e.g. 711875 ms), which is
    // meaningless to read. Show time elapsed from the first sample instead.
    const t0 = n > 0 ? data.t[0] : 0;
    const out = new Array(n);
    for (let i = 0; i < n; i++) {
      const raw = {}, volts = {};
      for (const c of chIds) {
        const v = data.channels[c]?.[i];
        raw[c] = v;
        volts[c] = v !== undefined ? rawToVolts(v, channelConfigs?.[c]?.gain || 1) : null;
      }
      out[i] = { i, t: data.t[i] - t0, raw, volts };
    }
    return out;
  }, [data, chIds, channelConfigs]);

  const virtualizer = useVirtualizer({
    count: rows.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 30,
    overscan: 20,
  });

  const handleExport = () => {
    downloadText(toCsv(rows, chIds), `${(title || "capture").replace(/[^a-z0-9-_]+/gi, "_")}.csv`);
  };

  return (
    <div className="data-table card">
      <div className="dt-head">
        <h3>{title || "Sample data"}</h3>
        <div className="dt-meta">
          <span>{rows.length.toLocaleString()} rows</span>
          <button onClick={handleExport} disabled={rows.length === 0}>Export CSV</button>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="dt-empty">No samples yet.</p>
      ) : (
        <div className="dt-scroll" ref={parentRef}>
          <div className="dt-grid-head" style={colStyle}>
            <div className="dt-cell dt-th dt-idx" style={{ gridRow: "1 / span 2" }}>#</div>
            <div className="dt-cell dt-th dt-num" style={{ gridRow: "1 / span 2" }}>t (ms)</div>
            {chIds.map((c) => (
              <div key={c} className="dt-cell dt-th dt-group" style={{ gridColumn: "span 2" }}>{c.toUpperCase()}</div>
            ))}
            {chIds.map((c) => (
              <Fragment key={c}>
                <div className="dt-cell dt-th dt-sub dt-num">raw</div>
                <div className="dt-cell dt-th dt-sub dt-num">volts</div>
              </Fragment>
            ))}
          </div>

          <div className="dt-body" style={{ height: virtualizer.getTotalSize() }}>
            {virtualizer.getVirtualItems().map((vi) => {
              const r = rows[vi.index];
              return (
                <div
                  key={vi.key}
                  className={`dt-row ${vi.index % 2 ? "dt-alt" : ""}`}
                  style={{ ...colStyle, transform: `translateY(${vi.start}px)` }}
                >
                  <div className="dt-cell dt-idx">{r.i}</div>
                  <div className="dt-cell dt-num">{r.t.toFixed(2)}</div>
                  {chIds.map((c) => (
                    <Fragment key={c}>
                      <div className="dt-cell dt-num">{r.raw[c] ?? "—"}</div>
                      <div className="dt-cell dt-num dt-volts">
                        {r.volts[c] !== null && r.volts[c] !== undefined ? r.volts[c].toFixed(4) : "—"}
                      </div>
                    </Fragment>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
