// Kept out of TabNav.jsx so that file only exports a component — mixing
// component and non-component exports breaks React Fast Refresh, which
// leaves stale state behind after edits during development.
export const TABS = [
  { id: "data", label: "Data table" },
  { id: "recordings", label: "Recordings" },
  { id: "setup", label: "Setup", admin: true },
  { id: "wiring", label: "Wiring", admin: true },
  { id: "device", label: "Device setup", admin: true },
  { id: "firmware", label: "Firmware", admin: true },
  { id: "guide", label: "Guide", admin: true },
];

export const PUBLIC_TAB_IDS = TABS.filter((t) => !t.admin).map((t) => t.id);
