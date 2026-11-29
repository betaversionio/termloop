import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app } from "electron";
import { findRunningDaemon } from "@termloop/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const POLL_INTERVAL_MS = 500;
const POLL_TIMEOUT_MS = 20000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Path to the bundled CLI's entry point. A packaged build copies apps/cli/dist here as
 * an extra resource (see package.json's build.extraResources) so the app never depends
 * on the end user having Node, npm, or termloop installed separately — only in local
 * dev (unpackaged) does this read straight out of the monorepo's own apps/cli/dist. */
function resolveCliEntry(): string {
  if (app.isPackaged) {
    return path.join(process.resourcesPath, "cli", "index.js");
  }
  return path.join(__dirname, "../../cli/dist/index.js");
}

function spawnDaemon(): void {
  const cliEntry = resolveCliEntry();
  // ELECTRON_RUN_AS_NODE makes Electron's own bundled binary behave like a plain node
  // runtime for this one child process — a packaged app ships no separate Node.js
  // install of its own, so this is the only Node available to run the CLI's JS with.
  const child = spawn(process.execPath, [cliEntry, "--no-open"], {
    detached: true,
    stdio: "ignore",
    env: { ...process.env, ELECTRON_RUN_AS_NODE: "1" },
  });
  child.unref();
}

async function waitForDaemon(): Promise<string | null> {
  const deadline = Date.now() + POLL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const found = await findRunningDaemon();
    if (found) return `http://localhost:${found.port}`;
    await sleep(POLL_INTERVAL_MS);
  }
  return null;
}

/** Finds a running TermLoop daemon — reusing one already started separately (e.g. via
 * `npx termloop` in a terminal) rather than starting a second one — spawning the
 * bundled one automatically if none is found. Same discovery/spawn pattern the VS Code
 * extension's daemonManager.ts uses, adapted to run the bundled CLI instead of relying
 * on `termloop`/`npx` being on the end user's PATH. */
export async function ensureDaemon(): Promise<string> {
  const existing = await findRunningDaemon();
  if (existing) {
    return `http://localhost:${existing.port}`;
  }

  spawnDaemon();
  const url = await waitForDaemon();
  if (!url) {
    throw new Error("Timed out waiting for the TermLoop daemon to start");
  }
  return url;
}
