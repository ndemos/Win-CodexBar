import { useEffect, useState } from "react";
import { watchWindowsTheme, type ResolvedTheme, type ThemeChoice } from "./useTheme";

/** The tray panel's three themes; light is the look it always had. */
export type PanelTheme = "light" | "dark" | "tinted";

/**
 * The tray panel's theme from Appearance. Light, Dark and Tinted as chosen;
 * Automatic follows the Windows app theme to light or dark, never tinted,
 * read when the panel mounts, on focus and visibility, and whenever the
 * choice changes to Automatic. The panel's window is pinned dark like the
 * others, so its media query cannot be used. Until the first read answers,
 * Automatic shows dark, the theme the window's own fill takes when the read
 * fails (`get_system_theme`).
 */
export function usePanelTheme(choice: ThemeChoice): PanelTheme {
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>("dark");

  useEffect(() => {
    if (choice !== "auto") return;
    return watchWindowsTheme(setSystemTheme);
  }, [choice]);

  return choice === "auto" ? systemTheme : choice;
}
