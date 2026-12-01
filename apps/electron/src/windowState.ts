import fs from "node:fs";
import path from "node:path";
import { app, screen, type BrowserWindow, type Rectangle } from "electron";

interface State {
  bounds?: Rectangle;
  maximized?: boolean;
  fullscreen?: boolean;
}

const file = () => path.join(app.getPath("userData"), "window-state.json");

function read(): State {
  try {
    return JSON.parse(fs.readFileSync(file(), "utf-8")) as State;
  } catch {
    return {};
  }
}

/** Saved bounds, unless they'd put the window off every connected display. */
export function savedBounds(): { bounds?: Rectangle; maximized: boolean; fullscreen: boolean } {
  const s = read();
  let bounds = s.bounds;
  if (bounds) {
    const area = screen.getDisplayMatching(bounds).workArea;
    const visible =
      bounds.x < area.x + area.width - 50 &&
      bounds.x + bounds.width > area.x + 50 &&
      bounds.y < area.y + area.height - 50 &&
      bounds.y + bounds.height > area.y;
    if (!visible) bounds = undefined;
  }
  return { bounds, maximized: !!s.maximized, fullscreen: !!s.fullscreen };
}

/** Saves the window's position and size whenever it changes (debounced) and on close. */
export function trackWindowState(win: BrowserWindow): void {
  let timer: NodeJS.Timeout | undefined;
  const save = () => {
    if (win.isDestroyed()) return;
    const state: State = {
      // Normal bounds, so un-maximizing next time restores the size the user chose.
      bounds: win.getNormalBounds(),
      maximized: win.isMaximized(),
      fullscreen: win.isFullScreen(),
    };
    try {
      fs.mkdirSync(path.dirname(file()), { recursive: true });
      fs.writeFileSync(file(), JSON.stringify(state));
    } catch {
      // best effort
    }
  };
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(save, 400);
  };
  for (const ev of ["resize", "move", "maximize", "unmaximize", "enter-full-screen", "leave-full-screen"] as const) {
    win.on(ev as "resize", later);
  }
  win.on("close", () => {
    clearTimeout(timer);
    save();
  });
}
