#!/usr/bin/env node

import { Command } from "commander";
import { openBrowser } from "./openBrowser.js";
import path from "path";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import express, { type Request, type Response, type NextFunction } from "express";
import { findRunningDaemon, registerAsDaemon } from "./daemon/discover.js";
import { dynamicImport } from "./dynamicImport.js";
import { registerSshCommands } from "./ssh/commands.js";
import { registerStorageCommands } from "./storage/commands.js";
import { registerForwardCommands } from "./forward/commands.js";
import { registerMonitorCommands } from "./monitor/commands.js";
import { registerMenuCommand } from "./menu.js";
import { registerUpdateCommand } from "./update.js";
import { registerUpdateNotice, updateNotice } from "./updateNotice.js";
import { c } from "./theme.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Read from package.json rather than hardcoding, so `termloop --version` can't drift
// out of sync with the actual published version. dist/index.js always ships one
// directory below package.json, both when run from the repo and after npm install.
const { version } = JSON.parse(
  readFileSync(path.join(__dirname, "../package.json"), "utf-8")
) as { version: string };

const pkgRoot = path.join(__dirname, "..");

const program = new Command();

program
  .name("termloop")
  .description("Browser-based OS-like UI for managing remote servers via SSH")
  .version(version)
  .option("-p, --port <number>", "Port to run on", "3721")
  .option(
    "--host <address>",
    "Address to listen on. Default 127.0.0.1 (this machine only); 0.0.0.0 exposes TermLoop to your network, protected by an access token",
    process.env.TERMLOOP_HOST || "127.0.0.1"
  )
  .option("--no-open", "Don't open browser automatically")
  .action(async (opts) => {
    const port = parseInt(opts.port);
    const host: string = opts.host;

    const { accent: cyan, success: green, dim, bold, brand } = c;

    console.log(`\n  ${dim("Starting")} ${bold(brand("◆ TermLoop"))}${dim("...")}\n`);

    const existing = await findRunningDaemon(port);
    if (existing) {
      const url = `http://localhost:${existing.port}`;
      console.log(`  ${green("Already running")} at ${cyan(url)}\n`);
      if (opts.open !== false) {
        openBrowser(url);
      }
      return;
    }

    // Dynamic import from bundled server directory (inside dist/)
    const { createApp } = await dynamicImport("./server/main.js");
    const { app, server, init, token } = await createApp(port, host);

    // Static files must be registered BEFORE NestJS init,
    // otherwise NestJS's 404 handler intercepts them
    const webDist = path.resolve(__dirname, "web");
    app.use(express.static(webDist));

    // SPA catch-all: serve index.html for client-side routes,
    // but let /api and /mcp requests fall through to NestJS
    app.get("{*path}", (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith("/api") || req.path === "/mcp") {
        return next();
      }
      // Pass "index.html" + { root } rather than a joined absolute path — express's
      // sendFile (via the `send` package) treats every segment of an absolute path as
      // subject to its dotfile check when no root is given, and npx's cache lives under
      // "~/.npm/_npx/...", so "index.html" would 404 there for every real `npx termloop` user.
      res.sendFile("index.html", { root: webDist });
    });

    await init();

    server.once("error", async (err: NodeJS.ErrnoException) => {
      if (err.code === "EADDRINUSE") {
        // Another process won the race to become the daemon since our check above.
        const raced = await findRunningDaemon(port);
        if (raced) {
          const url = `http://localhost:${raced.port}`;
          console.log(`  ${green("Already running")} at ${cyan(url)}\n`);
          if (opts.open !== false) openBrowser(url);
          return;
        }
      }
      console.error(`  Failed to start: ${err.message}`);
      process.exit(1);
    });

    server.listen(port, host, () => {
      registerAsDaemon(port);
      const url = `http://localhost:${port}`;
      console.log(`  ${green("Ready!")} ${bold("TermLoop")} is running at ${cyan(url)}`);
      if (token) {
        // Exposed: other machines need the token. This machine never does.
        const yellow = c.warn;
        const shown = host === "0.0.0.0" || host === "::" ? "<this-machine's-ip>" : host;
        console.log(`\n  ${yellow("Exposed")} on ${bold(host)}:${port}. Other devices sign in with the access token:`);
        console.log(`  ${cyan(`http://${shown}:${port}/?token=${token}`)}`);
        console.log(`  ${dim("(also saved in ~/.termloop/auth-token; set TERMLOOP_TOKEN to choose your own)")}`);
      }
      const notice = updateNotice(version, pkgRoot);
      if (notice) console.log(`\n  ${notice}`);
      console.log(`\n  ${dim("Press")} ${dim(bold("Ctrl+C"))} ${dim("to stop")}\n`);

      if (opts.open !== false) {
        openBrowser(url);
      }
    });
  });

program
  .command("mcp")
  .description("Start the MCP server so an AI CLI can drive your SSH connections")
  .option("-p, --port <number>", "Daemon port to use if one needs to be started", "3721")
  .action(async (opts) => {
    const { runMcpServer } = await import("./mcp/server.js");
    await runMcpServer(parseInt(opts.port));
  });

registerSshCommands(program);
registerStorageCommands(program);
registerForwardCommands(program);
registerMonitorCommands(program);
registerMenuCommand(program, version);
registerUpdateCommand(program, version, pkgRoot);
registerUpdateNotice(program, version, pkgRoot);

// Explicit rather than relying on commander's auto-detection: it treats any process
// with `process.versions.electron` set as "running under Electron" and then guesses
// argv's shape from `process.defaultApp` — which is also unset for a plain Node.js
// child process spawned via `ELECTRON_RUN_AS_NODE=1` (see apps/electron's daemon.ts),
// making it misparse argv as if the script path were a stray user argument. This is
// a perfectly normal "node script.js" invocation regardless of which binary happens
// to be running it, so say so explicitly instead of leaving it to a heuristic that
// can be wrong.
program.parse(process.argv, { from: "node" });
