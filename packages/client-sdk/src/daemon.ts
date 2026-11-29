import fs from "fs";
import os from "os";
import path from "path";

export interface DaemonInfo {
  pid: number;
  port: number;
  startedAt: number;
}

const DAEMON_FILE = path.join(os.homedir(), ".termloop", "daemon.json");

export function readDaemonFile(): DaemonInfo | null {
  try {
    const raw = fs.readFileSync(DAEMON_FILE, "utf-8");
    return JSON.parse(raw) as DaemonInfo;
  } catch {
    return null;
  }
}

/** True if a TermLoop server (not just anything) answers /api/health on this port. */
export async function checkHealth(port: number, timeoutMs = 1000): Promise<boolean> {
  // "localhost" can resolve to ::1 or 127.0.0.1 depending on how the server bound — try both.
  for (const host of ["127.0.0.1", "[::1]"]) {
    try {
      const res = await fetch(`http://${host}:${port}/api/health`, {
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) continue;
      const body = (await res.json()) as { status?: string };
      if (body?.status === "ok") return true;
    } catch {
      // not reachable on this host — try the next
    }
  }
  return false;
}

/**
 * Returns the port of an already-running, healthy TermLoop daemon, or null if none is reachable.
 * Checks the lockfile first, then `fallbackPort` directly — a server started some other way
 * (`pnpm dev:server`, the Electron app, an older build) may not have written the lockfile.
 */
export async function findRunningDaemon(fallbackPort?: number): Promise<{ port: number } | null> {
  const info = readDaemonFile();
  if (info && (await checkHealth(info.port))) return { port: info.port };
  if (fallbackPort && fallbackPort !== info?.port && (await checkHealth(fallbackPort))) {
    return { port: fallbackPort };
  }
  return null;
}
