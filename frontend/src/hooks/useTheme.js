import { useCallback, useEffect, useLayoutEffect, useState } from "react";

const STORAGE_KEY = "oscilloscope.theme";

// The light theme is fully built and working — palette, scope canvas, the
// lot — but the app ships dark-only for now. Flip this to true to bring the
// toggle back in the header; nothing else needs changing.
export const THEME_TOGGLE_ENABLED = false;

function initialTheme() {
  // With the toggle hidden there'd be no way back from light, so don't let
  // a stored value or the OS preference put us there.
  if (!THEME_TOGGLE_ENABLED) return "dark";
  const stored = localStorage.getItem(STORAGE_KEY);
  if (stored === "light" || stored === "dark") return stored;
  return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

export function useTheme() {
  const [theme, setTheme] = useState(initialTheme);

  // Layout effect, not a passive one: React flushes all layout effects
  // (child→parent) before any passive effect, so this guarantees the
  // attribute — and therefore the CSS variables — are updated before
  // CrtScope's passive effect reads them with getComputedStyle. With a
  // plain useEffect the canvas would read the previous theme's palette.
  useLayoutEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  useEffect(() => {
    if (THEME_TOGGLE_ENABLED) localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    if (!THEME_TOGGLE_ENABLED) return;
    setTheme((t) => (t === "dark" ? "light" : "dark"));
  }, []);

  return { theme, toggleTheme };
}
