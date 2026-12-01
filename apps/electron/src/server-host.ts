/**
 * Runs the TermLoop server inside the desktop app, in an Electron utility process
 * (see server.ts). It is the same NestJS server the npm CLI runs, using the same
 * ~/.termloop data, and it registers itself in ~/.termloop/daemon.json so
 * `termloop ssh`, `termloop mcp` and VS Code use this server while the app is open.
 *
 * argv: <serverRoot> <port>, where serverRoot holds server/main.js and web/index.html.
 * Messages to the app: { type: "ready", port } | { type: "error", message }.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import type { Request, Response, NextFunction } from "express";

const DATA_DIR = path.join(os.homedir(), ".termloop");
const DAEMON_FILE = path.join(DATA_DIR, "daemon.json");

const parentPort = (process as unknown as { parentPort: { postMessage(msg: unknown): void } }).parentPort;

function writeDaemonFile(port: number): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DAEMON_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify({ pid: process.pid, port, startedAt: Date.now() }, null, 2));
  fs.renameSync(tmp, DAEMON_FILE);
}

function removeDaemonFile(): void {
  try {
    const current = JSON.parse(fs.readFileSync(DAEMON_FILE, "utf-8")) as { pid?: number };
    if (current.pid === process.pid) fs.unlinkSync(DAEMON_FILE);
  } catch {
    // gone or unreadable
  }
}

async function main(): Promise<void> {
  const [serverRoot, portArg] = process.argv.slice(-2);
  const port = Number(portArg);
  const serverMain = path.join(serverRoot, "server", "main.js");
  const webDist = path.join(serverRoot, "web");

  const { createApp } = (await import(pathToFileURL(serverMain).href)) as {
    createApp: (port: number, host: string) => Promise<{
      app: import("express").Express;
      server: import("node:http").Server;
      init: () => Promise<void>;
    }>;
  };
  // express comes from the server's own node_modules, not this bundle.
  const express = createRequire(serverMain)("express") as typeof import("express");

  const { app, server, init } = await createApp(port, "127.0.0.1");

  // Same static + SPA fallback as the CLI (apps/cli/src/index.ts); must precede Nest's init.
  app.use(express.static(webDist));
  app.get("{*path}", (req: Request, res: Response, next: NextFunction) => {
    if (req.path.startsWith("/api") || req.path === "/mcp") return next();
    res.sendFile("index.html", { root: webDist });
  });

  await init();

  await new Promise<void>((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "127.0.0.1", () => resolve());
  });

  writeDaemonFile(port);
  process.on("exit", removeDaemonFile);
  for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => process.exit(0));

  parentPort.postMessage({ type: "ready", port });
}

main().catch((err: unknown) => {
  const message = err instanceof Error ? err.stack || err.message : String(err);
  console.error(message);
  parentPort.postMessage({ type: "error", message: err instanceof Error ? err.message : String(err) });
  setTimeout(() => process.exit(1), 100);
});
