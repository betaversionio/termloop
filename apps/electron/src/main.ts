import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, BrowserWindow, Menu, dialog, ipcMain, session, shell, type MenuItemConstructorOptions } from "electron";
import { ServerStartError, ensureServer, hostsServer, logFile, onServerExit, stopServer } from "./server.js";
import { ACTION_SCHEME, disconnectedPage, errorPage, loadingPage } from "./pages.js";
import { savedBounds, trackWindowState } from "./windowState.js";
import { checkForUpdatesManually, initUpdater } from "./updater.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const isMac = process.platform === "darwin";
/** Height of the web UI's top bar (h-12), which doubles as the title bar. */
const TITLEBAR_HEIGHT = 48;
const DOCS_URL = "https://betaversionio.github.io/termloop/";
const ISSUES_URL = "https://github.com/betaversionio/termloop/issues";

/** Origin of the server the windows are showing, e.g. http://localhost:3721. */
let daemonOrigin: string | null = null;

const isDaemonUrl = (url: string) => {
  if (!daemonOrigin) return false;
  try {
    return new URL(url).origin === daemonOrigin;
  } catch {
    return false;
  }
};

function openExternal(url: string): void {
  // Only hand the OS schemes that open a browser or mail client, never file:// or app schemes.
  if (/^(https?|mailto):/i.test(url)) void shell.openExternal(url);
}

/** Only show a loading screen if startup is unusually slow; normally the window just
 * appears once the UI is ready, like any native app. */
const SLOW_START_MS = 2500;

/** Shows a window the first time it's called for it (applying the remembered state). */
const reveals = new WeakMap<BrowserWindow, () => void>();
function reveal(win: BrowserWindow): void {
  if (!win.isDestroyed()) reveals.get(win)?.();
}

/** Loads `route` from the server (starting it if needed). The window stays hidden until
 * the UI has loaded, or until it's clear startup is slow enough to need a loading screen. */
async function loadApp(win: BrowserWindow, route = "/"): Promise<void> {
  const slow = setTimeout(() => {
    if (win.isDestroyed() || win.isVisible()) return;
    win.loadURL(loadingPage()).then(
      () => reveal(win),
      () => {} // superseded by the real page
    );
  }, SLOW_START_MS);
  try {
    const base = await ensureServer();
    daemonOrigin = new URL(base).origin;
    clearTimeout(slow);
    if (!win.isDestroyed()) await win.loadURL(new URL(route, base).toString());
  } catch (err) {
    clearTimeout(slow);
    if (win.isDestroyed()) return;
    const title = err instanceof Error ? err.message : "Couldn't start TermLoop";
    const details = err instanceof ServerStartError ? err.details : undefined;
    await win.loadURL(errorPage(title, details)).catch(() => {});
  }
  reveal(win);
}

function handleAction(win: BrowserWindow, url: string): void {
  const action = url.slice(`${ACTION_SCHEME}//`.length).replace(/\/$/, "");
  if (action === "retry") void loadApp(win);
  if (action === "logs") shell.showItemInFolder(logFile());
}

function createWindow(route = "/"): BrowserWindow {
  const first = BrowserWindow.getAllWindows().length === 0;
  const saved = first ? savedBounds() : { maximized: false, fullscreen: false, bounds: undefined };
  // Cascade extra windows off the focused one.
  const focused = BrowserWindow.getFocusedWindow();
  const cascade = !first && focused ? focused.getBounds() : undefined;

  const win = new BrowserWindow({
    width: saved.bounds?.width ?? cascade?.width ?? 1280,
    height: saved.bounds?.height ?? cascade?.height ?? 800,
    x: saved.bounds?.x ?? (cascade ? cascade.x + 28 : undefined),
    y: saved.bounds?.y ?? (cascade ? cascade.y + 28 : undefined),
    minWidth: 900,
    minHeight: 600,
    title: "TermLoop",
    ...(devIcon && !isMac ? { icon: devIcon } : {}),
    backgroundColor: "#0a0a0a",
    show: false,
    // No OS title bar: the web UI's top bar (its tabs) is the title bar. macOS keeps its
    // traffic lights inside it; Windows/Linux draw their controls over its right end.
    titleBarStyle: "hidden",
    ...(isMac
      ? { trafficLightPosition: { x: 16, y: 17 } }
      : { titleBarOverlay: { color: "#0a0a0a", symbolColor: "#e5e5e5", height: TITLEBAR_HEIGHT } }),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });
  if (first) trackWindowState(win);

  let shown = false;
  reveals.set(win, () => {
    if (shown) return;
    shown = true;
    if (saved.maximized) win.maximize();
    if (saved.fullscreen) win.setFullScreen(true);
    win.show();
  });

  const wc = win.webContents;

  win.on("enter-full-screen", () => wc.send("fullscreen", true));
  win.on("leave-full-screen", () => wc.send("fullscreen", false));

  // The window only ever shows the server's UI and our own built-in pages.
  wc.on("will-navigate", (event, url) => {
    if (url.startsWith(ACTION_SCHEME)) {
      event.preventDefault();
      handleAction(win, url);
    } else if (!isDaemonUrl(url) && !url.startsWith("data:")) {
      event.preventDefault();
      openExternal(url);
    }
  });

  wc.setWindowOpenHandler(({ url }) => {
    if (isDaemonUrl(url)) {
      const { pathname, search } = new URL(url);
      // File downloads (SFTP, folder zips) save in place instead of opening a blank window.
      if (pathname.startsWith("/api/")) wc.downloadURL(url);
      else createWindow(pathname + search);
      return { action: "deny" };
    }
    openExternal(url);
    return { action: "deny" };
  });

  // The server went away (stopped from a terminal, crashed, …).
  wc.on("did-fail-load", (_e, code, _desc, url, isMainFrame) => {
    if (!isMainFrame || code === -3 /* ABORTED */ || !isDaemonUrl(url)) return;
    void win.loadURL(disconnectedPage());
  });
  wc.on("render-process-gone", (_e, details) => {
    if (details.reason === "clean-exit") return;
    void win.loadURL(errorPage(`The window crashed (${details.reason}).`));
  });

  // Basic edit menu for text fields and selections. Pages with their own context
  // menu (the terminal, the file manager) prevent this from showing.
  wc.on("context-menu", (_e, params) => {
    const items: MenuItemConstructorOptions[] = [];
    if (params.isEditable) {
      items.push({ role: "cut", enabled: params.editFlags.canCut }, { role: "copy", enabled: params.editFlags.canCopy });
      items.push({ role: "paste", enabled: params.editFlags.canPaste }, { type: "separator" }, { role: "selectAll" });
    } else if (params.selectionText.trim()) {
      items.push({ role: "copy" });
    }
    if (params.linkURL && /^https?:/.test(params.linkURL) && !isDaemonUrl(params.linkURL)) {
      if (items.length) items.push({ type: "separator" });
      items.push({ label: "Open Link in Browser", click: () => openExternal(params.linkURL) });
    }
    if (items.length) Menu.buildFromTemplate(items).popup({ window: win });
  });

  void loadApp(win, route);
  return win;
}

function setUpSession(): void {
  const ses = session.defaultSession;

  // Only what the web UI uses (copy/paste in the terminal, fullscreen), and only for the server.
  const allowed = new Set(["clipboard-read", "clipboard-sanitized-write", "fullscreen"]);
  ses.setPermissionRequestHandler((wc, permission, callback) => {
    callback(allowed.has(permission) && isDaemonUrl(wc.getURL()));
  });
  ses.setPermissionCheckHandler((_wc, permission, origin) => allowed.has(permission) && isDaemonUrl(origin));

  // Download progress on the dock icon / taskbar button.
  ses.on("will-download", (_e, item) => {
    const win = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
    item.on("updated", () => {
      const total = item.getTotalBytes();
      win?.setProgressBar(total > 0 ? item.getReceivedBytes() / total : 2 /* indeterminate */);
    });
    item.once("done", (_ev, state) => {
      win?.setProgressBar(-1);
      if (state === "completed" && isMac) app.dock?.downloadFinished(item.getSavePath());
    });
  });
}

function buildMenu(): void {
  const updates: MenuItemConstructorOptions = { label: "Check for Updates…", click: checkForUpdatesManually };

  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.name,
            submenu: [
              { role: "about" },
              updates,
              { type: "separator" },
              { role: "services" },
              { type: "separator" },
              { role: "hide" },
              { role: "hideOthers" },
              { role: "unhide" },
              { type: "separator" },
              { role: "quit" },
            ] as MenuItemConstructorOptions[],
          },
        ]
      : []),
    {
      label: "File",
      submenu: [
        { label: "New Window", accelerator: "CmdOrCtrl+N", click: () => createWindow() },
        { type: "separator" },
        isMac ? { role: "close" } : { role: "quit" },
      ],
    },
    { role: "editMenu" },
    {
      label: "View",
      submenu: [
        { role: "reload" },
        { role: "forceReload" },
        { role: "toggleDevTools" },
        { type: "separator" },
        { role: "resetZoom" },
        { role: "zoomIn" },
        { role: "zoomOut" },
        { type: "separator" },
        { role: "togglefullscreen" },
      ],
    },
    { role: "windowMenu" },
    {
      role: "help",
      submenu: [
        { label: "Documentation", click: () => openExternal(DOCS_URL) },
        { label: "Report an Issue", click: () => openExternal(ISSUES_URL) },
        { type: "separator" },
        { label: "Show Server Log", click: () => shell.showItemInFolder(logFile()) },
        ...(isMac ? [] : [{ type: "separator" } as MenuItemConstructorOptions, updates]),
      ],
    },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// Unpackaged, this runs the stock Electron binary: give it TermLoop's name and icon
// (packaged builds get both from electron-builder).
app.setName("TermLoop");
const devIcon = app.isPackaged ? undefined : path.join(__dirname, "../build/icon.png");

// One app instance: a second launch just focuses the existing window.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const win = BrowserWindow.getAllWindows()[0] ?? createWindow();
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  });

  if (process.platform === "win32") app.setAppUserModelId("io.betaversion.termloop");
  app.setAboutPanelOptions({
    applicationName: "TermLoop",
    applicationVersion: app.getVersion(),
    copyright: "MIT License",
    website: DOCS_URL,
  });

  app.whenReady().then(() => {
    if (devIcon && isMac) app.dock?.setIcon(devIcon);
    setUpSession();
    buildMenu();
    createWindow();
    initUpdater();

    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  // Keep the native window controls inside the page's title bar, in its colours.
  ipcMain.on("titlebar", (event, bar: { height: number; bg: string; fg: string }) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || !bar.height) return;
    if (isMac) {
      win.setWindowButtonPosition({ x: 16, y: Math.max(4, Math.round((bar.height - 14) / 2)) });
    } else {
      try {
        win.setTitleBarOverlay({ color: bar.bg, symbolColor: bar.fg, height: bar.height });
      } catch {
        // unparseable colour from the page; keep the current overlay
      }
    }
  });

  // If the server this app hosts dies, say so instead of leaving a dead UI.
  onServerExit(() => {
    for (const win of BrowserWindow.getAllWindows()) {
      if (isDaemonUrl(win.webContents.getURL())) void win.loadURL(disconnectedPage());
    }
  });

  app.on("window-all-closed", () => {
    if (!isMac) app.quit();
  });

  // The server lives and dies with the app. (One started from a terminal isn't ours and
  // keeps running.) Confirm first if quitting would close the terminals that live in it.
  let confirmedQuit = false;
  app.on("before-quit", (event) => {
    if (confirmedQuit || !hostsServer()) return;
    const open = BrowserWindow.getAllWindows().some((w) => isDaemonUrl(w.webContents.getURL()));
    if (!open) return;
    event.preventDefault();
    void dialog
      .showMessageBox({
        type: "question",
        buttons: ["Quit", "Cancel"],
        defaultId: 0,
        cancelId: 1,
        message: "Quit TermLoop?",
        detail: "Open terminal sessions and port forwards will be closed.",
      })
      .then(({ response }) => {
        if (response !== 0) return;
        confirmedQuit = true;
        app.quit();
      });
  });
  app.on("will-quit", stopServer);
}
