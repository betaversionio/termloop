import * as p from "@clack/prompts";
import type { Command } from "commander";
import type { ServerConnection, TermLoopClient } from "@termloop/client";
import { addConnectionFlow, resolveConnection } from "./ssh/commands.js";
import { runInteractiveSession, target } from "./ssh/session.js";
import { explore } from "./storage/commands.js";
import { forwardCmd, printTable, stopCmd } from "./forward/commands.js";
import { statsView } from "./monitor/stats.js";
import { networkView } from "./monitor/network.js";
import { psCmd } from "./monitor/processes.js";
import { execCmd } from "./monitor/exec.js";
import { openBrowser } from "./openBrowser.js";
import { daemonIsInProcess, ensureDaemon } from "./daemon/ensure.js";
import { createClient } from "@termloop/client";
import { c } from "./theme.js";
import { orExit, run, type DaemonOpts } from "./ui.js";

const LOGO = [
  "▀█▀ █▀▀ █▀█ █▀▄▀█ █   █▀█ █▀█ █▀█",
  " █  ██▄ █▀▄ █ ▀ █ █▄▄ █▄█ █▄█ █▀▀",
];

function banner(version: string, summary: string): void {
  console.log("");
  for (const line of LOGO) console.log(`  ${c.brand(line)}`);
  console.log(`  ${c.dim(`v${version}  ·  ${summary}`)}`);
  console.log("");
}

type ServerAction = "shell" | "stats" | "net" | "ps" | "exec" | "forward" | "back";

async function serverMenu(client: TermLoopClient, conn: ServerConnection): Promise<void> {
  let last: ServerAction = "shell";
  for (;;) {
    const action: ServerAction = orExit(
      await p.select<ServerAction>({
        initialValue: last,
        message: `${c.accent(c.bold(conn.name))} ${c.dim(target(conn))}`,
        options: [
          { value: "shell", label: "Open a shell", hint: `termloop ssh ${conn.name}` },
          { value: "stats", label: "Live stats", hint: "CPU, memory, disks, processes" },
          { value: "net", label: "Network", hint: "throughput, interfaces, ports" },
          { value: "ps", label: "Processes", hint: "top 15 by CPU" },
          { value: "exec", label: "Run a command" },
          { value: "forward", label: "Forward a port", hint: "until Ctrl+C" },
          { value: "back", label: c.dim("← Back") },
        ],
      })
    );
    last = action;
    const live = { interval: "2" };
    switch (action) {
      case "back":
        return;
      case "shell":
        await runInteractiveSession(client, conn);
        console.log("");
        break;
      case "stats":
        await statsView(client, conn, live);
        break;
      case "net":
        await networkView(client, conn, live);
        break;
      case "ps":
        await psCmd(client, conn, { limit: "15" });
        break;
      case "exec":
        await execCmd(client, [conn], [], {});
        process.exitCode = undefined; // a failing remote command shouldn't fail the menu
        console.log("");
        break;
      case "forward":
        // Runs until Ctrl+C, which stops the forwards and exits.
        await forwardCmd(client, conn.id, [], {});
        return;
    }
  }
}

type MainAction = "servers" | "add" | "storage" | "forwards" | "web" | "quit";

export async function homeMenu(client: TermLoopClient, baseUrl: string, version: string): Promise<void> {
  if (!process.stdin.isTTY) throw new Error("The menu needs a terminal. See `termloop --help` for scriptable commands.");

  const [conns, storages, tunnels] = await Promise.all([
    client.connections.list(),
    client.storage.list().catch(() => []),
    client.tunnels.list().catch(() => []),
  ]);
  const n = (k: number, word: string) => `${k} ${word}${k === 1 ? "" : "s"}`;
  banner(
    version,
    [n(conns.length, "server"), n(storages.length, "storage account"), tunnels.length ? n(tunnels.length, "forward") + " running" : ""]
      .filter(Boolean)
      .join("  ·  ")
  );

  let last: MainAction = "servers";
  for (;;) {
    const forwards = await client.tunnels.list().catch(() => []);
    const action: MainAction = orExit(
      await p.select<MainAction>({
        initialValue: last,
        message: "What do you want to do?",
        options: [
          { value: "servers", label: "Servers", hint: "shell, stats, network, processes, ports" },
          { value: "storage", label: "Cloud storage", hint: "S3, R2, MinIO, GCS buckets" },
          { value: "forwards", label: "Port forwards", hint: forwards.length ? `${forwards.length} running` : "none running" },
          { value: "add", label: c.success("+ Add a server") },
          { value: "web", label: "Open the web app", hint: baseUrl.replace("http://", "") },
          { value: "quit", label: c.dim("Quit") },
        ],
      })
    );

    last = action === "add" ? "servers" : action;
    switch (action) {
      case "quit":
        p.outro(c.dim("See you!"));
        return;
      case "servers":
      case "add": {
        const conn =
          action === "add"
            ? await addConnectionFlow(client, { test: true })
            : await resolveConnection(client, undefined, { verb: "work with" });
        if (conn) await serverMenu(client, conn);
        break;
      }
      case "storage":
        await explore(client);
        break;
      case "forwards":
        if (!forwards.length) {
          p.log.info(`No forwards running. Start one from ${c.bold("Servers")} or with ${c.accent("termloop forward")}.`);
          break;
        }
        printTable(forwards);
        if (orExit(await p.confirm({ message: "Stop any of them?", initialValue: false }))) await stopCmd(client, []);
        break;
      case "web":
        if (daemonIsInProcess()) {
          p.log.warn(`The web app is served by ${c.accent("termloop")} itself — run it in another terminal.`);
        } else {
          await openBrowser(baseUrl);
          p.log.success(`Opened ${c.accent(baseUrl)}`);
        }
        break;
    }
  }
}

export function registerMenuCommand(program: Command, version: string): void {
  program
    .command("menu")
    .alias("home")
    .description("Interactive menu for everything: servers, stats, network, storage, port forwards")
    .option("--daemon-port <number>", "Daemon port to use if one needs to be started", "3721")
    .action(
      run(async (opts: DaemonOpts) => {
        const baseUrl = await ensureDaemon(parseInt(opts.daemonPort));
        await homeMenu(createClient({ baseUrl }), baseUrl, version);
      })
    );
}
