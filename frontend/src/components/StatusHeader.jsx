import { THEME_TOGGLE_ENABLED } from "../hooks/useTheme.js";
import "./StatusHeader.css";

function UserIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M12 12.8a3.9 3.9 0 1 0 0-7.8 3.9 3.9 0 0 0 0 7.8Z" />
      <path d="M4.8 19.6a7.4 7.4 0 0 1 14.4 0" strokeLinecap="round" />
    </svg>
  );
}

function SunIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <circle cx="12" cy="12" r="4.2" />
      <path
        d="M12 2.6v2.2M12 19.2v2.2M2.6 12h2.2M19.2 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M18.7 5.3l-1.6 1.6M6.9 17.1l-1.6 1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M20 13.4A8.2 8.2 0 1 1 10.6 4a6.6 6.6 0 0 0 9.4 9.4Z" strokeLinejoin="round" />
    </svg>
  );
}

export default function StatusHeader({
  status, connected, onSetMode, isAdmin, onSignIn, onSignOut, theme, onToggleTheme,
}) {
  const label = !connected
    ? "Disconnected"
    : status?.source === "simulated"
    ? "Simulated"
    : status?.source === "device"
    ? "Live device"
    : status?.mode === "live"
    ? "No signal"
    : "Idle";

  // The simulated source reports its "ip" as the string "simulated", which
  // would otherwise render as a redundant second "SIMULATED" chip.
  const showIp = status?.ip && status.ip !== "simulated";

  return (
    <header className="app-header">
      <div className="brand">
        <div className="mark" aria-hidden="true" />
        <div>
          <h1>ESP32 Oscilloscope</h1>
          <div className="sub">Live · Rev 1.0</div>
        </div>
      </div>

      <div className="header-right">
        <div className="mode-toggle" role="group" aria-label="Data source mode">
          <button
            type="button"
            className={status?.mode === "test" ? "on" : ""}
            onClick={() => onSetMode("test")}
            title="Use the built-in signal simulator"
          >
            Test
          </button>
          <button
            type="button"
            className={status?.mode === "live" ? "on" : ""}
            onClick={() => onSetMode("live")}
            title="Only show data from a real connected ESP32"
          >
            Live
          </button>
        </div>

        {/* Just the lamp — the Test/Live toggle already says which source is
            selected, so spelling it out again (plus the sample rate, which is
            fixed) was noise. The detail lives in the tooltip. */}
        <div
          className="pwr"
          title={showIp ? `${label} · ${status.ip} · ${status.rate} SPS` : `${label} · ${status?.rate ?? 800} SPS`}
        >
          <i className={`led ${connected ? "on" : "off"}`} aria-hidden="true" />
          <span className="sr-only">{label}</span>
        </div>

        <div className="header-actions">
          {/* Hidden while the app is dark-only — see THEME_TOGGLE_ENABLED. */}
          {THEME_TOGGLE_ENABLED && (
            <button
              type="button"
              className="icon-btn"
              onClick={onToggleTheme}
              title={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
            >
              {theme === "dark" ? <SunIcon /> : <MoonIcon />}
            </button>
          )}

          <button
            type="button"
            className={`icon-btn ${isAdmin ? "on" : ""}`}
            onClick={isAdmin ? onSignOut : onSignIn}
            title={isAdmin ? "Signed in as admin — click to sign out" : "Admin sign in"}
            aria-label={isAdmin ? "Sign out of admin" : "Admin sign in"}
          >
            <UserIcon />
          </button>
        </div>
      </div>
    </header>
  );
}
