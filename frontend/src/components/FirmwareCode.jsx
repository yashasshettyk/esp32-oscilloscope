import { useMemo, useState } from "react";
// Imported straight from the firmware directory so this view can never
// drift out of sync with the sketch you actually flash.
import firmwareSource from "../../../firmware/oscilloscope.ino?raw";
import { highlightCpp } from "../utils/highlightCpp.js";
import { downloadText } from "../utils/csv.js";
import "./FirmwareCode.css";

export default function FirmwareCode() {
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => {
    // Tokenize once for the whole file, then split tokens across lines so
    // each rendered row can carry its own line number.
    const tokens = highlightCpp(firmwareSource);
    const out = [[]];
    for (const tok of tokens) {
      const parts = tok.text.split("\n");
      parts.forEach((part, idx) => {
        if (idx > 0) out.push([]);
        if (part) out[out.length - 1].push({ text: part, cls: tok.cls });
      });
    }
    return out;
  }, []);

  const copy = () => {
    navigator.clipboard.writeText(firmwareSource).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    });
  };

  return (
    <div className="firmware-code">
      <div className="card fw-intro">
        <h3>oscilloscope.ino</h3>
        <p>
          The complete sketch running on the ESP32 — the exact file in this
          project's <code>firmware/</code> folder, shown live rather than a
          copy, so what you read here is what you flash.
        </p>
        <ul className="plain">
          <li>Open it in the Arduino IDE, install the libraries listed under Setup, pick your ESP32 board, and upload.</li>
          <li>Nothing needs editing before flashing unless your SD card module's CS pin isn't GPIO 5 — change <code>SD_CS_PIN</code> if so.</li>
          <li>WiFi credentials are <strong>not</strong> in this file; you set them from the Device setup tab after flashing.</li>
        </ul>
      </div>

      <div className="codewrap">
        <div className="cw-bar">
          <span>firmware / oscilloscope.ino</span>
          <div className="cw-actions">
            <button onClick={copy}>{copied ? "Copied" : "Copy"}</button>
            <button onClick={() => downloadText(firmwareSource, "oscilloscope.ino", "text/plain")}>
              Download
            </button>
          </div>
        </div>
        <div className="cw-scroll">
          <pre>
            <code>
              {lines.map((toks, idx) => (
                <span className="cw-line" key={idx}>
                  <span className="cw-ln">{idx + 1}</span>
                  <span className="cw-lc">
                    {toks.map((t, j) =>
                      t.cls ? (
                        <span key={j} className={t.cls}>{t.text}</span>
                      ) : (
                        <span key={j}>{t.text}</span>
                      )
                    )}
                  </span>
                </span>
              ))}
            </code>
          </pre>
        </div>
      </div>
    </div>
  );
}
