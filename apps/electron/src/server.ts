import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { app, utilityProcess, type UtilityProcess } from "electron";
import { findRunningDaemon } from "@termloop/client";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DEFAULT_PORT = 3721;
const START_TIMEOUT_MS = 30_000;
const DAEMON_FILE = path.join(os.homedir(), ".termloop", "daemon.json");

/** The server this app hosts, when it hosts one. */
let host: UtilityProcess | null = null;
let stopping = false;
const exitListeners = new Set<() => void>();

export function logFile(): string {
  return path.join(app.getPath("logs"), "server.log");
}

/** Holds server/main.js and web/: shipped inside the app (scripts/stage-cli.mjs), or the
 * monorepo's built CLI when running unpackaged. */
function serverRoot(): string {
  return app.isPackaged ? path.join(process.resourcesPath, "cli", "dist") : path.join(__dirname, "../../cli/dist");
}

function portIsFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", () => resolve(false));
    srv.listen(port, "127.0.0.1", () => srv.close(() => resolve(true)));
  });
}

function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.once("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address() as net.AddressInfo;
      srv.close(() => resolve(port));
    });
  });
}

function tail(file: string, lines = 14): string {
  try {
    return fs.readFileSync(file, "utf-8").trimEnd().split("\n").slice(-lines).join("\n");
  } catch {
    return "";
  }
}

export class ServerStartError extends Error {
  constructor(
    message: string,
    readonly details: string
  ) {
    super(message);
  }
}

/** Called when the server this app hosts exits unexpectedly. */
export function onServerExit(cb: () => void): void {
  exitListeners.add(cb);
}

async function startServer(): Promise<string> {
  const root = serverRoot();
  if (!fs.existsSync(path.join(root, "server", "main.js"))) {
    throw new ServerStartError(
      "The TermLoop server is missing from this build.",
      app.isPackaged ? `Expected ${root}. Reinstall the app.` : "Run `pnpm build:pkg` at the repo root, then restart."
    );
  }

  // The usual port lets the CLI's fallback probe find us; any free one works since we
  // register in daemon.json either way.
  const port = (await portIsFree(DEFAULT_PORT)) ? DEFAULT_PORT : await freePort();

  const log = logFile();
  fs.mkdirSync(path.dirname(log), { recursive: true });
  const out = fs.createWriteStream(log, { flags: "w" });
  out.write(`[${new Date().toISOString()}] TermLoop ${app.getVersion()} starting server on port ${port}\n`);

  const child = utilityProcess.fork(path.join(__dirname, "server-host.js"), [root, String(port)], {
    serviceName: "TermLoop Server",
    stdio: "pipe",
    env: { ...process.env, TERMLOOP_NO_UPDATE_CHECK: "1" },
  });
  child.stdout?.pipe(out, { end: false });
  child.stderr?.pipe(out, { end: false });
  host = child;

  return new Promise<string>((resolve, reject) => {
    let settled = false;
    let ready = false;
    const fail = (title: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      // Let the log stream flush the child's last words first.
      setTimeout(() => reject(new ServerStartError(title, tail(log))), 150);
    };
    const timer = setTimeout(() => {
      fail("Timed out waiting for the TermLoop server to start.");
      child.kill();
    }, START_TIMEOUT_MS);

    child.on("message", (msg: { type?: string; port?: number; message?: string }) => {
      if (msg.type === "ready" && !settled) {
        settled = true;
        ready = true;
        clearTimeout(timer);
        resolve(`http://localhost:${msg.port}`);
      } else if (msg.type === "error") {
        fail(`The TermLoop server couldn't start: ${msg.message}`);
      }
    });

    child.once("exit", (code) => {
      out.write(`\n[${new Date().toISOString()}] server exited with code ${code}\n`);
      if (host === child) host = null;
      removeDaemonFileFor(child.pid);
      if (!settled) fail(`The TermLoop server stopped while starting (exit code ${code}).`);
      else if (ready && !stopping) for (const cb of exitListeners) cb();
    });
  });
}

/** A killed utility process can't clean up after itself. */
function removeDaemonFileFor(pid: number | undefined): void {
  if (pid === undefined) return;
  try {
    const current = JSON.parse(fs.readFileSync(DAEMON_FILE, "utf-8")) as { pid?: number };
    if (current.pid === pid) fs.unlinkSync(DAEMON_FILE);
  } catch {
    // gone
  }
}

let pending: Promise<string> | null = null;
let shared = false;

/**
 * The server URL: this app's own server, started on first use. If a TermLoop server is
 * already running (`termloop` in a terminal), the app uses that one instead. Both work on
 * the same ~/.termloop data, and the data file can't safely have two servers writing it.
 */
export function ensureServer(): Promise<string> {
  pending ??= (async () => {
    const existing = await findRunningDaemon(DEFAULT_PORT);
    if (existing) {
      shared = !host;
      return `http://localhost:${existing.port}`;
    }
    shared = false;
    return startServer();
  })().finally(() => {
    pending = null;
  });
  return pending;
}

/** True when the app is showing a server it doesn't host (started from a terminal). */
export function usingExternalServer(): boolean {
  return shared;
}

export function hostsServer(): boolean {
  return host !== null;
}

export function stopServer(): void {
  if (!host) return;
  stopping = true;
  const pid = host.pid;
  host.kill();
  removeDaemonFileFor(pid);
  host = null;
}
