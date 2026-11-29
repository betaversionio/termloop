import { useState, useCallback, useEffect } from "react";

const STORAGE_KEY = "termloop:terminal-settings";

interface TerminalSettings {
  fontFamily: string;
  fontSize: number;
  themeName: string;
}

const defaults: TerminalSettings = {
  fontFamily: "'JetBrains Mono', 'Fira Code', 'Cascadia Code', monospace",
  fontSize: 14,
  themeName: "default-dark",
};

function load(): TerminalSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    return { ...defaults, ...JSON.parse(raw) };
  } catch {
    return defaults;
  }
}

/** Fired after a save so every mounted hook (Settings page, open terminals) picks it up. */
const CHANGE_EVENT = "termloop:terminal-settings-change";

function save(settings: TerminalSettings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {}
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function useTerminalSettings() {
  const [settings, setSettings] = useState<TerminalSettings>(load);

  // Stay in sync with changes made elsewhere: this tab (Settings page) or other browser tabs.
  useEffect(() => {
    const sync = () => setSettings(load());
    const onStorage = (e: StorageEvent) => e.key === STORAGE_KEY && sync();
    window.addEventListener(CHANGE_EVENT, sync);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener(CHANGE_EVENT, sync);
      window.removeEventListener("storage", onStorage);
    };
  }, []);

  const update = useCallback(
    (patch: Partial<TerminalSettings>) => {
      const next = { ...load(), ...patch };
      setSettings(next);
      save(next);
    },
    [],
  );

  const setFontFamily = useCallback(
    (fontFamily: string) => update({ fontFamily }),
    [update],
  );
  const setFontSize = useCallback(
    (fontSize: number) => update({ fontSize }),
    [update],
  );
  const setThemeName = useCallback(
    (themeName: string) => update({ themeName }),
    [update],
  );

  return { settings, setFontFamily, setFontSize, setThemeName };
}
