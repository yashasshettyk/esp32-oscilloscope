import { useEffect, useState, useCallback } from "react";
import { deviceApi } from "../utils/deviceApi.js";
import { recordingToCsv, downloadText, safeFilename } from "../utils/csv.js";
import ConfirmDialog from "./ConfirmDialog.jsx";
import "./RecordingsList.css";

function fmtDate(ts) {
  return new Date(ts).toLocaleString();
}
function fmtDuration(ms) {
  return ms >= 1000 ? `${(ms / 1000).toFixed(1)} s` : `${ms} ms`;
}

export default function RecordingsList({ deviceIp, refreshSignal, onLoad, activeId }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null); // { id, name } | null
  const [csvBusyId, setCsvBusyId] = useState(null);

  const refresh = useCallback(() => {
    if (!deviceIp) {
      setItems([]);
      setLoading(false);
      setLoadError(null);
      return;
    }
    setLoading(true);
    setLoadError(null);
    deviceApi
      .listRecordings(deviceIp)
      .then(setItems)
      .catch(() => {
        setItems([]);
        setLoadError("Couldn't reach the device to list recordings.");
      })
      .finally(() => setLoading(false));
  }, [deviceIp]);

  useEffect(() => { refresh(); }, [refresh, refreshSignal]);

  const requestDelete = (rec, e) => {
    e.stopPropagation();
    setPendingDelete(rec);
  };

  const confirmDelete = async () => {
    if (!pendingDelete) return;
    await deviceApi.deleteRecording(deviceIp, pendingDelete.id);
    setPendingDelete(null);
    refresh();
  };

  const handleCsv = async (rec, e) => {
    e.stopPropagation();
    setCsvBusyId(rec.id);
    try {
      const full = await deviceApi.getRecording(deviceIp, rec.id);
      downloadText(recordingToCsv(full), `${safeFilename(full.name)}.csv`);
    } catch {
      // best-effort — the button just stays available to retry
    } finally {
      setCsvBusyId(null);
    }
  };

  return (
    <div className="recordings card">
      <div className="rec-head">
        <h3>Recordings</h3>
        <span className="rec-count">{items.length}</span>
      </div>

      {!deviceIp && <p className="rec-empty">No device configured. Set a Device IP in Device setup — recordings live on its SD card.</p>}
      {deviceIp && loading && <p className="rec-empty">Loading…</p>}
      {deviceIp && !loading && loadError && <div className="note warn"><p>{loadError}</p></div>}
      {deviceIp && !loading && !loadError && items.length === 0 && <p className="rec-empty">No recordings yet. Hit Record on the scope to capture one.</p>}

      <ul className="rec-list">
        {items.map((r) => (
          <li key={r.id} className={`rec-item ${activeId === r.id ? "active" : ""}`} onClick={() => onLoad(r.id)}>
            <div className="rec-main">
              <div className="rec-name">{r.name}</div>
              <div className="rec-sub">{fmtDate(r.createdAt)} · {fmtDuration(r.durationMs)} · {r.pointCount?.toLocaleString()} pts</div>
            </div>
            <div className="rec-measures">
              {r.measurements?.freqHz ? <span>{r.measurements.freqHz >= 1000 ? `${(r.measurements.freqHz / 1000).toFixed(2)}kHz` : `${r.measurements.freqHz.toFixed(1)}Hz`}</span> : null}
              {r.measurements?.vpp ? <span>{r.measurements.vpp.toFixed(2)}Vpp</span> : null}
            </div>
            <div className="rec-actions">
              <button onClick={(e) => handleCsv(r, e)} disabled={csvBusyId === r.id}>{csvBusyId === r.id ? "…" : "CSV"}</button>
              <button onClick={(e) => requestDelete(r, e)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>

      <ConfirmDialog
        open={!!pendingDelete}
        title="Delete recording?"
        message={pendingDelete ? `"${pendingDelete.name}" will be permanently removed from the device's SD card.` : ""}
        confirmLabel="Delete"
        danger
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}
