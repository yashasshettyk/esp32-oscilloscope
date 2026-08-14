import { useCallback, useEffect, useState } from "react";

// ---------------------------------------------------------------------------
// IMPORTANT — this is a UI gate, NOT security.
//
// There is no server in this architecture, so there is nothing to verify
// credentials against. These values are compiled into the JavaScript bundle
// and are readable by anyone who opens DevTools or views the built assets.
//
// Its only job is to keep the technical tabs (device setup, wiring, firmware
// source) out of the way so a casual user lands on a clean scope. Do not put
// anything genuinely sensitive behind it, and do not reuse this password
// anywhere that matters.
// ---------------------------------------------------------------------------
const ADMIN_USER = "aksha@admin";
const ADMIN_PASS = "aksha@acce$$";

const STORAGE_KEY = "oscilloscope.isAdmin";

export function useAuth() {
  const [isAdmin, setIsAdmin] = useState(() => localStorage.getItem(STORAGE_KEY) === "true");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, String(isAdmin));
  }, [isAdmin]);

  // Returns true on success so the dialog can show an inline error itself
  // rather than this hook owning any UI state.
  const login = useCallback((username, password) => {
    const ok = username === ADMIN_USER && password === ADMIN_PASS;
    if (ok) setIsAdmin(true);
    return ok;
  }, []);

  const logout = useCallback(() => setIsAdmin(false), []);

  return { isAdmin, login, logout };
}
