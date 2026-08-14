import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { LIVE_NOTICE_KEY, isBlockedByMixedContent } from "../utils/liveMode.js";
import "./LiveModeDialog.css";

export default function LiveModeDialog({ open, deviceIp, onConfirm, onCancel }) {
  const [dontAsk, setDontAsk] = useState(false);
  const okRef = useRef(null);
  const blocked = isBlockedByMixedContent();

  useEffect(() => {
    if (!open) return;
    setDontAsk(false);
    okRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === "Escape") onCancel();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;

  const confirm = () => {
    if (dontAsk) localStorage.setItem(LIVE_NOTICE_KEY, "true");
    onConfirm();
  };

  return createPortal(
    <div className="live-overlay" onClick={onCancel}>
      <div
        className="live-card"
        role="alertdialog"
        aria-modal="true"
        aria-label="About Live mode"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="live-head">
          <div className="live-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M2.5 8.5a15 15 0 0 1 19 0M5.5 12a11 11 0 0 1 13 0M8.5 15.5a7 7 0 0 1 7 0" />
              <circle cx="12" cy="19.2" r="1.1" fill="currentColor" stroke="none" />
            </svg>
          </div>
          <div>
            <h3>Live mode talks straight to your device</h3>
            <p>
              There's no server in between — your browser connects directly to
              the ESP32 at <code>{deviceIp || "its IP"}</code> on your own network.
            </p>
          </div>
        </div>

        <p className="live-lead">Because of that, your browser may:</p>
        <ul className="plain">
          <li>Ask permission to <strong>find and connect to devices on your local network</strong> — say yes.</li>
          <li>Mark the connection <strong>“not secure”</strong>, because your ESP32 serves plain HTTP and has no certificate.</li>
        </ul>
        <p className="live-lead">
          Both are normal for talking to hardware on your own LAN. Nothing is
          sent anywhere else, and the data never leaves your network.
        </p>

        {blocked ? (
          <div className="note warn">
            <p>
              <strong>Heads up — this page is served over HTTPS.</strong>{" "}
              Browsers refuse to let a secure page open a plain-HTTP
              connection, so Live mode will most likely be blocked here
              rather than merely warned about. To use real hardware, open the
              app from your own machine over <code>http://</code> — see the
              Setup tab. Test mode works fine on this URL.
            </p>
          </div>
        ) : (
          <div className="note">
            <p>
              If the trace stays empty, check the device IP in{" "}
              <strong>Device setup</strong> and make sure this computer is on
              the same WiFi as the ESP32.
            </p>
          </div>
        )}

        <label className="live-dontask">
          <input type="checkbox" checked={dontAsk} onChange={(e) => setDontAsk(e.target.checked)} />
          <span>Don't show this again</span>
        </label>

        <div className="live-actions">
          <button type="button" className="live-cancel" onClick={onCancel}>Stay in Test</button>
          <button type="button" ref={okRef} className="live-ok" onClick={confirm}>
            Continue to Live
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
