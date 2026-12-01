import { spawn } from "child_process";
import fs from "fs";
import os from "os";
import path from "path";
import type { Command } from "commander";
import { c, sym } from "./theme.js";
import { PKG, REGISTRY, compareVersions } from "./update.js";

const DATA_DIR = path.join(os.homedir(), ".termloop");
const CACHE_FILE = path.join(DATA_DIR, "update-check.json");
const INTERVAL_MS = 24 * 60 * 60 * 1000;

/** Commands that must never print anything extra (machine-read output) or that already deal with updates. */
const SKIP_COMMANDS = new Set(["mcp", "self-update"]);

interface Cache {
  checkedAt: number;
  latest?: string;
}

function readCache(): Cache | null {
  try {
    return JSON.parse(fs.readFileSync(CACHE_FILE, "utf-8")) as Cache;
  } catch {
    return null;
  }
}

function writeCache(cache: Cache): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${CACHE_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(cache));
    fs.renameSync(tmp, CACHE_FILE);
  } catch {
    // best effort
  }
}

/** Asks the registry for the latest version in a detached process, so no command ever waits on the network. */
function refreshInBackground(previous: Cache | null): void {
  // Stamp first so parallel commands don't each start a check.
  writeCache({ checkedAt: Date.now(), latest: previous?.latest });
  const script = `
    const fs = require("fs");
    fetch(${JSON.stringify(`${REGISTRY}/${PKG}/latest`)}, { signal: AbortSignal.timeout(10000) })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (!j || typeof j.version !== "string") return;
        const file = ${JSON.stringify(CACHE_FILE)};
        const tmp = file + "." + process.pid + ".tmp";
        fs.writeFileSync(tmp, JSON.stringify({ checkedAt: Date.now(), latest: j.version }));
        fs.renameSync(tmp, file);
      })
      .catch(() => {});
  `;
  try {
    const child = spawn(process.execPath, ["-e", script], { detached: true, stdio: "ignore", windowsHide: true });
    child.on("error", () => {});
    child.unref();
  } catch {
    // best effort
  }
}

function disabled(): boolean {
  const env = process.env;
  return Boolean(
    env.TERMLOOP_NO_UPDATE_CHECK ||
      env.NO_UPDATE_NOTIFIER ||
      env.CI ||
      env.ELECTRON_RUN_AS_NODE ||
      process.versions.electron ||
      !process.stderr.isTTY
  );
}

/**
 * The "update available" line from the last check (or null), kicking off a fresh
 * check in the background when the last one is over a day old.
 */
export function updateNotice(current: string, pkgRoot: string): string | null {
  if (disabled()) return null;
  const cache = readCache();
  if (!cache || Date.now() - cache.checkedAt > INTERVAL_MS) refreshInBackground(cache);
  const latest = cache?.latest;
  if (!latest || compareVersions(current, latest) >= 0) return null;

  const viaNpx = pkgRoot.split(path.sep).join("/").includes("/_npx/");
  const how = viaNpx ? `npx ${PKG}@latest` : `${PKG} self-update`;
  return `${c.warn(sym.warn)} Update available ${c.dim(`v${current}`)} ${sym.arrow} ${c.accent(`v${latest}`)}  ${c.dim("Run")} ${c.accent(how)}`;
}

/**
 * Shows the update notice once the command finishes, so it never interrupts a prompt
 * or a live screen. The root command (the web app daemon) prints it itself at startup.
 */
export function registerUpdateNotice(program: Command, current: string, pkgRoot: string): void {
  program.hook("preAction", (_root, action) => {
    if (action === program) return;
    for (let cmd: Command | null = action; cmd; cmd = cmd.parent) {
      if (SKIP_COMMANDS.has(cmd.name())) return;
    }
    if (action.opts().json) return;

    const notice = updateNotice(current, pkgRoot);
    if (!notice) return;
    process.once("exit", () => {
      process.stderr.write(`\n  ${notice}\n\n`);
    });
  });
}
