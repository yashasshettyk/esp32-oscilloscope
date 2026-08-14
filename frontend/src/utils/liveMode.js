// Kept out of LiveModeDialog.jsx so that file only exports a component —
// mixing component and non-component exports breaks React Fast Refresh.
export const LIVE_NOTICE_KEY = "oscilloscope.liveNoticeSeen";

// True when the page itself is served over HTTPS. That matters a lot here:
// a secure page is not allowed to open a plain-http/ws connection to a
// device on the LAN, so Live mode can't just look alarming — it will be
// blocked outright. Served over http:// (or localhost) it works fine.
export function isBlockedByMixedContent() {
  return window.location.protocol === "https:";
}
