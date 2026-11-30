import type { Command } from "commander";
import type { ServerConnection, TermLoopClient } from "@termloop/client";
import { resolveConnection } from "../ssh/commands.js";
import { connectDaemon, run, type DaemonOpts } from "../ui.js";
import type { MonitorOpts } from "./common.js";
import { statsView } from "./stats.js";
import { networkView, type NetOpts } from "./network.js";
import { killCmd, psCmd, type KillOpts, type PsOpts } from "./processes.js";
import { execCmd, type ExecOpts } from "./exec.js";

const DAEMON_PORT = ["--daemon-port <number>", "Daemon port to use if one needs to be started", "3721"] as const;

function liveOptions(cmd: Command): Command {
  return cmd
    .option("--once", "print one snapshot instead of the live view")
    .option("--json", "print one snapshot as JSON")
    .option("-i, --interval <seconds>", "refresh interval for the live view", "2")
    .option(...DAEMON_PORT);
}

export function registerMonitorCommands(program: Command): void {
  liveOptions(
    program
      .command("stats")
      .alias("top")
      .description("Live dashboard for a server: CPU, memory, load, disks, network and top processes")
      .argument("[server]", "connection name, id, or user@host — omit to pick")
      .option("-s, --sort <key>", "sort processes by cpu or mem", "cpu")
  )
    .addHelpText(
      "after",
      `
Keys (live view):  q quit · c / m sort by cpu / memory · p pause · r refresh

Examples:
  $ termloop stats                pick a server
  $ termloop top prod             live view of "prod"
  $ termloop stats prod --once    one snapshot, e.g. for a script or a log
  $ termloop stats prod --json | jq '.stats.memory'`
    )
    .action(
      run(async (server: string | undefined, opts: MonitorOpts & DaemonOpts & { sort?: string }) => {
        const client = await connectDaemon(opts);
        const conn = await resolveConnection(client, server, { verb: "monitor" });
        await statsView(client, conn, opts);
      })
    );

  liveOptions(
    program
      .command("net")
      .alias("network")
      .description("Live network view: throughput, interfaces, TCP sockets and listening ports")
      .argument("[server]", "connection name, id, or user@host — omit to pick")
      .option("-a, --all", "include loopback and container/VM interfaces")
  )
    .addHelpText(
      "after",
      `
Keys (live view):  q quit · a show/hide virtual interfaces · r refresh

Examples:
  $ termloop net prod
  $ termloop net prod --once --all
  $ termloop net prod --json | jq '.listening'`
    )
    .action(
      run(async (server: string | undefined, opts: NetOpts & DaemonOpts) => {
        const client = await connectDaemon(opts);
        const conn = await resolveConnection(client, server, { verb: "inspect" });
        await networkView(client, conn, opts);
      })
    );

  const ps = program
    .command("ps")
    .description("List the processes on a server (top 100 by CPU), or stop some with `ps kill`")
    .argument("[server]", "connection name, id, or user@host — omit to pick")
    .option("-s, --sort <key>", "cpu, mem or pid", "cpu")
    .option("-n, --limit <n>", "how many to show", "25")
    .option("-f, --filter <text>", "only processes whose command, user or pid matches")
    .option("--json", "print JSON")
    .option(...DAEMON_PORT)
    .addHelpText(
      "after",
      `
Examples:
  $ termloop ps prod                     top 25 by CPU
  $ termloop ps prod -s mem -n 10        top 10 by memory
  $ termloop ps prod -f node             only node processes
  $ termloop ps kill prod                pick processes to stop
  $ termloop ps kill prod 1234 5678      SIGTERM; add --force for SIGKILL`
    )
    .action(
      run(async (server: string | undefined, opts: PsOpts & DaemonOpts) => {
        const client = await connectDaemon(opts);
        const conn = await resolveConnection(client, server, { verb: "list processes on" });
        await psCmd(client, conn, opts);
      })
    );

  ps.command("kill")
    .description("Stop processes on a server (SIGTERM, or SIGKILL with --force)")
    .argument("[server]", "connection name, id, or user@host — omit to pick")
    .argument("[pids...]", "process ids — omit to pick from a list")
    .option("--force", "send SIGKILL instead of SIGTERM")
    .option("-y, --yes", "don't ask for confirmation")
    .action(
      run(async (server: string | undefined, pids: string[], opts: KillOpts, cmd: Command) => {
        const client = await connectDaemon(cmd.optsWithGlobals<DaemonOpts>());
        const conn = await resolveConnection(client, server, { verb: "stop processes on", allowAdd: false });
        await killCmd(client, conn, pids, opts);
      })
    );

  program
    .command("exec")
    .alias("run")
    .description("Run a command on one or more servers and print its output")
    .argument("[server]", "connection name or id; several separated by commas (web,db) — omit to pick")
    .argument("[command...]", "the command (put it after -- if it has its own flags)")
    .option("--all", "run on every saved server")
    .option("--json", "print results as JSON")
    .option(...DAEMON_PORT)
    .allowUnknownOption()
    .addHelpText(
      "after",
      `
With one server the output is passed straight through and the exit code is the remote one,
so it works in scripts. With several, each server's output is shown under its name.

Examples:
  $ termloop exec prod uptime
  $ termloop exec prod -- df -h /
  $ termloop exec web,worker -- systemctl is-active nginx
  $ termloop exec --all -- uname -a`
    )
    .action(
      run(async (server: string | undefined, command: string[], opts: ExecOpts & DaemonOpts & { all?: boolean }) => {
        const client = await connectDaemon(opts);
        let conns: ServerConnection[];
        if (opts.all) {
          if (server) command = [server, ...command];
          conns = await client.connections.list();
          if (!conns.length) throw new Error("No saved connections. Add one with `termloop ssh add`.");
        } else {
          conns = await resolveMany(client, server);
        }
        await execCmd(client, conns, command, opts);
      })
    );
}

async function resolveMany(client: TermLoopClient, arg: string | undefined): Promise<ServerConnection[]> {
  const names = (arg ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  if (names.length <= 1) return [await resolveConnection(client, names[0], { verb: "run a command on", allowAdd: false })];
  const out: ServerConnection[] = [];
  for (const n of names) {
    const conn = await resolveConnection(client, n, { allowAdd: false });
    if (!out.some((x) => x.id === conn.id)) out.push(conn);
  }
  return out;
}
