import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTestSource } from "./hooks/useTestSource.js";
import { useDeviceSource } from "./hooks/useDeviceSource.js";
import { useRecorder } from "./hooks/useRecorder.js";
import { usePlaybackSource } from "./hooks/usePlaybackSource.js";
import { useAuth } from "./hooks/useAuth.js";
import { useTheme } from "./hooks/useTheme.js";
import { computeMeasurements } from "./utils/measurements.js";
import { deviceApi } from "./utils/deviceApi.js";
import { CHANNEL_IDS, VOLTS_DIV, TIME_DIV_MS, stepIndex } from "./utils/scaleOptions.js";

import StatusHeader from "./components/StatusHeader.jsx";
import CrtScope from "./components/CrtScope.jsx";
import ControlPanel from "./components/ControlPanel.jsx";
import PlaybackPanel from "./components/PlaybackPanel.jsx";
import MeasurementBar from "./components/MeasurementBar.jsx";
import CursorReadout from "./components/CursorReadout.jsx";
import TabNav from "./components/TabNav.jsx";
import { PUBLIC_TAB_IDS } from "./utils/tabs.js";
import DataTable from "./components/DataTable.jsx";
import RecordingsList from "./components/RecordingsList.jsx";
import DeviceSetup from "./components/DeviceSetup.jsx";
import Guide from "./components/Guide.jsx";
import SetupGuide from "./components/SetupGuide.jsx";
import Wiring from "./components/Wiring.jsx";
import FirmwareCode from "./components/FirmwareCode.jsx";
import LoginDialog from "./components/LoginDialog.jsx";
import LiveModeDialog from "./components/LiveModeDialog.jsx";
import { LIVE_NOTICE_KEY } from "./utils/liveMode.js";
import "./App.css";

const LIVE_TABLE_WINDOW = 1500;
const DEVICE_IP_KEY = "oscilloscope.deviceIp";

// 20 Hz over a 100 ms window — 40 samples per cycle, so the default view is
// a clean curve rather than something near the Nyquist limit.
const DEFAULT_DISPLAY = {
  timeDivMs: 10,
  voltsDivByChannel: { ch1: 1, ch2: 1, ch3: 1, ch4: 1 },
};

function defaultRecordingName() {
  return `Capture ${new Date().toLocaleTimeString()}`;
}

export default function App() {
  const { isAdmin, login, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [loginOpen, setLoginOpen] = useState(false);
  const [liveNoticeOpen, setLiveNoticeOpen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [mode, setMode] = useState("test"); // purely local UI state — no server to ask
  const [deviceIp, setDeviceIp] = useState(() => localStorage.getItem(DEVICE_IP_KEY) || "192.168.4.1");
  useEffect(() => localStorage.setItem(DEVICE_IP_KEY, deviceIp), [deviceIp]);

  const testSource = useTestSource();
  const deviceSource = useDeviceSource(mode === "live" ? deviceIp : null);
  const active = mode === "test" ? testSource : deviceSource;

  const recorder = useRecorder(active.subscribe);

  const [display, setDisplay] = useState(() => ({ ...DEFAULT_DISPLAY }));
  const [measurements, setMeasurements] = useState(null);
  const [activeTab, setActiveTab] = useState("data");
  const [loadedRecording, setLoadedRecording] = useState(null);
  const [liveSnapshot, setLiveSnapshot] = useState({ t: [], channels: {} });
  const [recordingsSignal, setRecordingsSignal] = useState(0);
  const [recordingName, setRecordingName] = useState(defaultRecordingName);
  const [saveNotice, setSaveNotice] = useState(null);
  const activeNameRef = useRef("");
  const [cursorsEnabled, setCursorsEnabled] = useState(false);
  const [cursorReadout, setCursorReadout] = useState(null);

  const playback = usePlaybackSource(loadedRecording);
  const isPlayback = !!loadedRecording;

  const onMeasurements = useCallback((m) => setMeasurements(m), []);
  const onCursorReadout = useCallback((r) => setCursorReadout(r), []);

  // Switching to Live makes the browser reach out to hardware on the LAN,
  // which triggers a local-network permission prompt and an "insecure"
  // warning. Explain that up front rather than letting it look alarming.
  const handleSetMode = useCallback((next) => {
    if (next === "live" && localStorage.getItem(LIVE_NOTICE_KEY) !== "true") {
      setLiveNoticeOpen(true);
      return;
    }
    setMode(next);
  }, []);

  // Zoom from the on-screen pad. delta -1 zooms in (smaller per-division
  // value), +1 zooms out. Volts applies to whichever channels are enabled so
  // the whole trace scales together.
  const handleZoom = useCallback((axis, delta) => {
    setDisplay((d) => {
      if (axis === "reset") return { ...DEFAULT_DISPLAY };
      if (axis === "time") {
        return { ...d, timeDivMs: TIME_DIV_MS[stepIndex(TIME_DIV_MS, d.timeDivMs, delta)] };
      }
      const next = { ...d.voltsDivByChannel };
      for (const id of CHANNEL_IDS) {
        next[id] = VOLTS_DIV[stepIndex(VOLTS_DIV, next[id] || 1, delta)];
      }
      return { ...d, voltsDivByChannel: next };
    });
  }, []);

  // Signing out while on an admin-only tab would otherwise leave the user
  // staring at a panel with no tab selected — fall back to a public one.
  useEffect(() => {
    if (!isAdmin && !PUBLIC_TAB_IDS.includes(activeTab)) setActiveTab(PUBLIC_TAB_IDS[0]);
  }, [isAdmin, activeTab]);

  // Periodic snapshot of the live buffer for the Data Table (independent of
  // the canvas's requestAnimationFrame loop — a table doesn't need 60fps).
  const { config: activeConfig, getBuffer: activeGetBuffer } = active;
  useEffect(() => {
    if (loadedRecording || !activeConfig) return;
    const tick = () => {
      const enabled = CHANNEL_IDS.filter((id) => activeConfig.channels[id]?.enabled);
      if (enabled.length === 0) { setLiveSnapshot({ t: [], channels: {} }); return; }
      const primary = enabled.includes(activeConfig.trigger.source) ? activeConfig.trigger.source : enabled[0];
      const { times } = activeGetBuffer(primary).last(LIVE_TABLE_WINDOW);
      const channels = {};
      for (const id of enabled) channels[id] = activeGetBuffer(id).last(LIVE_TABLE_WINDOW).values;
      setLiveSnapshot({ t: times, channels });
    };
    tick();
    const iv = setInterval(tick, 1000);
    return () => clearInterval(iv);
  }, [activeConfig, loadedRecording, activeGetBuffer]);

  const handleRecord = () => {
    if (!active.config) return;
    const enabled = CHANNEL_IDS.filter((id) => active.config.channels[id]?.enabled);
    const primary = enabled.includes(active.config.trigger.source) ? active.config.trigger.source : enabled[0];
    if (!primary) return;
    activeNameRef.current = recordingName.trim() || defaultRecordingName();
    recorder.start(primary);
  };

  const handleStop = async () => {
    const { durationMs, samples } = recorder.stop();
    if (!samples.t.length) return;
    const primary = Object.keys(samples.channels)[0];
    const gain = active.config?.channels?.[primary]?.gain || 1;
    const m = computeMeasurements(samples.channels[primary], samples.t, { gain });

    const channels = {};
    for (const id of Object.keys(samples.channels)) {
      channels[id] = active.config.channels[id];
    }

    const record = {
      name: activeNameRef.current || defaultRecordingName(),
      durationMs,
      sampleRate: active.status?.rate || 800,
      channels,
      measurements: m || {},
      pointCount: samples.t.length,
      samples,
    };
    setRecordingName(defaultRecordingName());

    // Show the capture immediately — it's already in memory, so making the
    // user wait on a network round-trip (up to the request timeout if the
    // device is unreachable) would make Stop feel frozen. The SD-card save
    // then runs in the background and only updates the notice.
    setLoadedRecording({ ...record, id: `local-${Date.now()}`, createdAt: Date.now() });
    setActiveTab("data");

    if (!deviceIp) {
      setSaveNotice("No device configured, so this capture isn't saved anywhere yet. Set a Device IP in Device setup to save future captures to its SD card.");
      return;
    }

    setSaveNotice("Saving to the device's SD card…");
    try {
      const saved = await deviceApi.createRecording(deviceIp, record);
      // Swap in the real id so playback/CSV/delete address the stored copy.
      setLoadedRecording((cur) => (cur ? { ...cur, id: saved.id } : cur));
      setSaveNotice(null);
      setRecordingsSignal((s) => s + 1);
    } catch {
      setSaveNotice("Couldn't save to the device's SD card — this capture is shown here but not stored. Check Device setup and the connection.");
    }
  };

  const handleLoadRecording = async (id) => {
    const rec = await deviceApi.getRecording(deviceIp, id);
    setLoadedRecording(rec);
    setSaveNotice(null);
    setActiveTab("data");
  };

  const handleExitPlayback = () => {
    setLoadedRecording(null);
    setSaveNotice(null);
  };

  const noSignal = !isPlayback && mode === "live" && active.status?.source !== "device";

  // Memoized so the merged object keeps a stable identity between renders.
  const headerStatus = useMemo(() => ({ ...active.status, mode }), [active.status, mode]);

  const playbackConfig = useMemo(() => {
    if (!loadedRecording) return null;
    const source = Object.keys(loadedRecording.channels)[0] || "ch1";
    return { channels: loadedRecording.channels, trigger: { mode: "auto", level: 0, source } };
  }, [loadedRecording]);

  const playbackStatus = useMemo(
    () => (loadedRecording ? { source: "playback", rate: loadedRecording.sampleRate } : null),
    [loadedRecording]
  );

  const tableData = loadedRecording ? loadedRecording.samples : liveSnapshot;
  const tableConfigs = loadedRecording ? loadedRecording.channels : active.config?.channels;
  const tableTitle = loadedRecording ? loadedRecording.name : "Live buffer";

  return (
    <>
      <StatusHeader
        status={headerStatus}
        connected={active.connected}
        onSetMode={handleSetMode}
        isAdmin={isAdmin}
        onSignIn={() => setLoginOpen(true)}
        onSignOut={logout}
        theme={theme}
        onToggleTheme={toggleTheme}
      />

      <div className="wrap">
        <div className="scope-section">
          <CrtScope
            config={isPlayback ? playbackConfig : active.config}
            status={isPlayback ? playbackStatus : headerStatus}
            getBuffer={isPlayback ? playback.getBuffer : active.getBuffer}
            display={display}
            onMeasurements={onMeasurements}
            noSignal={noSignal}
            cursorsEnabled={cursorsEnabled}
            onCursorReadout={onCursorReadout}
            theme={theme}
            paused={paused && !isPlayback}
            onZoom={handleZoom}
          />
          {isPlayback ? (
            <PlaybackPanel recording={loadedRecording} playback={playback} onExit={handleExitPlayback} />
          ) : (
            <ControlPanel
              config={active.config}
              status={active.status}
              updateConfig={active.updateConfig}
              display={display}
              setDisplay={setDisplay}
              recorder={recorder}
              recordingName={recordingName}
              setRecordingName={setRecordingName}
              cursorsEnabled={cursorsEnabled}
              setCursorsEnabled={setCursorsEnabled}
              paused={paused}
              setPaused={setPaused}
              onRecord={handleRecord}
              onStop={handleStop}
            />
          )}
        </div>

        {cursorsEnabled ? <CursorReadout readout={cursorReadout} /> : <MeasurementBar measurements={measurements} />}
      </div>

      <TabNav active={activeTab} onChange={setActiveTab} isAdmin={isAdmin} />

      <main className="wrap">
        {saveNotice && activeTab === "data" && (
          <div className="note warn save-notice"><p>{saveNotice}</p></div>
        )}
        {activeTab === "data" && (
          <DataTable data={tableData} channelConfigs={tableConfigs} title={tableTitle} />
        )}
        {activeTab === "recordings" && (
          <RecordingsList
            deviceIp={deviceIp}
            refreshSignal={recordingsSignal}
            onLoad={handleLoadRecording}
            activeId={loadedRecording?.id}
          />
        )}
        {isAdmin && activeTab === "setup" && <SetupGuide />}
        {isAdmin && activeTab === "wiring" && <Wiring />}
        {isAdmin && activeTab === "device" && <DeviceSetup deviceIp={deviceIp} setDeviceIp={setDeviceIp} />}
        {isAdmin && activeTab === "firmware" && <FirmwareCode />}
        {isAdmin && activeTab === "guide" && <Guide />}
      </main>

      <LoginDialog open={loginOpen} onLogin={login} onClose={() => setLoginOpen(false)} />

      <LiveModeDialog
        open={liveNoticeOpen}
        deviceIp={deviceIp}
        onConfirm={() => { setLiveNoticeOpen(false); setMode("live"); }}
        onCancel={() => setLiveNoticeOpen(false)}
      />
    </>
  );
}
