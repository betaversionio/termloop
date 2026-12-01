import { app, dialog, shell } from "electron";
import electronUpdater from "electron-updater";
import { stopServer } from "./server.js";

const { autoUpdater } = electronUpdater;

const RELEASES_URL = "https://github.com/betaversionio/termloop/releases";
const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000;

let manualCheck = false;
let downloadedVersion: string | null = null;

function promptRestart(version: string): void {
  void dialog
    .showMessageBox({
      type: "info",
      buttons: ["Restart now", "Later"],
      defaultId: 0,
      cancelId: 1,
      message: `TermLoop ${version} is ready to install`,
      detail: "Restart TermLoop to finish updating. Otherwise it's installed the next time you quit.",
    })
    .then(({ response }) => {
      if (response !== 0) return;
      // The user chose to restart, so skip the "close your terminals?" prompt on quit.
      stopServer();
      autoUpdater.quitAndInstall();
    });
}

/** Background updates from GitHub Releases (tags `desktop-vX.Y.Z`). Only in packaged builds. */
export function initUpdater(): void {
  if (!app.isPackaged) return;

  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.logger = null;

  autoUpdater.on("update-available", (info) => {
    if (manualCheck) {
      void dialog.showMessageBox({
        type: "info",
        message: `Downloading TermLoop ${info.version}`,
        detail: "You'll be asked to restart when it's ready.",
      });
    }
  });
  autoUpdater.on("update-not-available", () => {
    if (manualCheck) {
      void dialog.showMessageBox({ type: "info", message: "You're up to date", detail: `TermLoop ${app.getVersion()} is the latest version.` });
    }
    manualCheck = false;
  });
  autoUpdater.on("update-downloaded", (info) => {
    manualCheck = false;
    downloadedVersion = info.version;
    promptRestart(info.version);
  });
  autoUpdater.on("error", (err) => {
    if (!manualCheck) return; // background checks fail quietly (offline, rate limits, …)
    manualCheck = false;
    void dialog
      .showMessageBox({
        type: "warning",
        buttons: ["Open downloads page", "Close"],
        defaultId: 0,
        cancelId: 1,
        message: "Couldn't update automatically",
        detail: `${err.message}\n\nYou can download the latest version from GitHub instead.`,
      })
      .then(({ response }) => {
        if (response === 0) void shell.openExternal(`${RELEASES_URL}/latest`);
      });
  });

  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  setTimeout(check, 10_000);
  setInterval(check, CHECK_INTERVAL_MS).unref();
}

/** "Check for Updates…" menu item. */
export function checkForUpdatesManually(): void {
  if (!app.isPackaged) {
    void dialog.showMessageBox({ type: "info", message: "Updates are only available in installed builds." });
    return;
  }
  if (downloadedVersion) {
    promptRestart(downloadedVersion);
    return;
  }
  manualCheck = true;
  autoUpdater.checkForUpdates().catch(() => {});
}
