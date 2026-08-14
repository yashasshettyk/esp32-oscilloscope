import { useState } from "react";
import { deviceApi, isTimeoutError } from "../utils/deviceApi.js";
import "./DeviceSetup.css";

export default function DeviceSetup({ deviceIp, setDeviceIp }) {
  const [ssid, setSsid] = useState("");
  const [password, setPassword] = useState("");

  const [info, setInfo] = useState(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const [saved, setSaved] = useState(false);

  const checkDevice = async () => {
    setChecking(true);
    setCheckError(null);
    setInfo(null);
    try {
      setInfo(await deviceApi.info(deviceIp));
    } catch (err) {
      setCheckError(
        isTimeoutError(err)
          ? "Timed out waiting for the device. Make sure you're on the same network (or joined its Oscilloscope-Setup AP) and the IP is correct."
          : err.message === "Failed to fetch"
          ? "Couldn't reach the device. Make sure you're on the same network (or joined its Oscilloscope-Setup AP) and the IP is correct."
          : err.message
      );
    } finally {
      setChecking(false);
    }
  };

  const saveToDevice = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveError(null);
    setSaved(false);
    try {
      await deviceApi.setWifi(deviceIp, { ssid, password });
      setSaved(true);
    } catch (err) {
      setSaveError(
        isTimeoutError(err)
          ? "No response before the device likely rebooted — this is expected. Reconnect and use Check status to confirm."
          : err.message === "Failed to fetch"
          ? "Couldn't reach the device to save settings — check the IP and network."
          : err.message
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="device-setup">
      <div className="card">
        <h3>First time setup</h3>
        <p>
          A freshly flashed ESP32 starts its own network so it can always be
          configured, even before it knows your WiFi. The device hosts this
          whole app's data connection directly — there's no separate server.
        </p>
        <ul className="plain">
          <li>Join WiFi network <code>Oscilloscope-Setup</code>, password <code>12345678</code>, from this device</li>
          <li>Set Device IP below to <code>192.168.4.1</code> and hit Check status</li>
          <li>Optionally give it your home WiFi so it can join that instead</li>
        </ul>
        <div className="note">
          <p>Already configured before? Its setup AP stays running alongside your WiFi — enter its LAN IP instead (check your router, or the serial monitor at 115200 baud) to reconfigure without rejoining the AP.</p>
        </div>
      </div>

      <div className="card">
        <h3>Device IP</h3>
        <p>This is the address the whole app uses for live data, config, and recordings — not just for this setup form.</p>
        <div className="ds-row">
          <input
            type="text"
            className="name-input"
            value={deviceIp}
            onChange={(e) => setDeviceIp(e.target.value)}
            placeholder="192.168.4.1"
          />
          <button type="button" className="ds-btn" onClick={checkDevice} disabled={checking || !deviceIp}>
            {checking ? "Checking…" : "Check status"}
          </button>
        </div>

        {checkError && <div className="note warn"><p>{checkError}</p></div>}

        {info && (
          <dl className="ds-info">
            <div className="spec"><dt>WiFi</dt><dd className={info.connected ? "good" : ""}>{info.connected ? `Connected · ${info.ip}` : "Not connected"}</dd></div>
            <div className="spec"><dt>Signal</dt><dd>{info.connected ? `${info.rssi} dBm` : "—"}</dd></div>
            <div className="spec"><dt>Setup AP</dt><dd>{info.apIp}</dd></div>
            <div className="spec"><dt>Saved SSID</dt><dd>{info.ssid || "none"}</dd></div>
            <div className="spec"><dt>SD card</dt><dd className={info.sdReady ? "good" : ""}>{info.sdReady ? "Ready" : "Not detected"}</dd></div>
          </dl>
        )}
      </div>

      <form className="card" onSubmit={saveToDevice}>
        <h3>Configure WiFi</h3>
        <p>Sent directly to the device at the IP above — saved to flash and applied immediately.</p>

        <div className="ctl">
          <div className="ctl-top"><label>WiFi network name (SSID)</label></div>
          <input type="text" className="name-input" value={ssid} onChange={(e) => setSsid(e.target.value)} required />
        </div>
        <div className="ctl">
          <div className="ctl-top"><label>WiFi password</label></div>
          <input type="password" className="name-input" value={password} onChange={(e) => setPassword(e.target.value)} />
        </div>

        {saveError && <div className="note warn"><p>{saveError}</p></div>}
        {saved && <div className="note"><p>Saved — the device is rebooting and will try to connect. Check back with "Check status" in a few seconds.</p></div>}

        <button type="submit" className="record-btn" disabled={saving}>
          {saving ? "Saving…" : "Save to device"}
        </button>
      </form>
    </div>
  );
}
