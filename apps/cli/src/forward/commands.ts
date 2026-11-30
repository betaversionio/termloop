import net from "net";
import type { Command } from "commander";
import * as p from "@clack/prompts";
import type { ServerConnection, TermLoopClient, TunnelInfo, TunnelInput } from "@termloop/client";
import { daemonIsInProcess } from "../daemon/ensure.js";
import { resolveConnection } from "../ssh/commands.js";
import { target } from "../ssh/session.js";
import { c, connectDaemon, formatBytes, orExit, run, spinner, type DaemonOpts } from "../ui.js";

export interface ForwardOpts {
  detach?: boolean;
  expose?: boolean;
}

export function registerForwardCommands(program: Command): void {
  const forward = program
    .command("forward")
    .alias("tunnel")
    .description("Forward local ports to ports on (or reachable from) an SSH server")
    .argument("[server]", "connection name, id, or user@host — omit to pick")
    .argument("[specs...]", "[bind:]localPort[:remoteHost]:remotePort  (like ssh -L), or just a port")
    .option("-d, --detach", "keep the forward running in the TermLoop daemon after this command exits")
    .option("--expose", "listen on all interfaces (0.0.0.0) so other machines can use the forward")
    .option("--daemon-port <number>", "Daemon port to use if one needs to be started", "3721")
    .addHelpText(
      "after",
      `
Spec forms (local side first, like ssh -L):
  5432                          localhost:5432        → localhost:5432 on the server
  8080:80                       localhost:8080        → localhost:80
  8080:db.internal:5432         localhost:8080        → db.internal:5432 (as seen from the server)
  0.0.0.0:8080:localhost:80     all interfaces:8080   → localhost:80
  0:3000                        any free local port   → localhost:3000

Examples:
  $ termloop forward                       pick a server and one of its listening ports
  $ termloop forward prod 5432 6379        Postgres + Redis from "prod", until Ctrl+C
  $ termloop forward prod 8080:80 -d       keep running in the background
  $ termloop forward ls                    list active forwards
  $ termloop forward stop                  pick forwards to stop`
    )
    .action(
      run(async (server: string | undefined, specs: string[], opts: ForwardOpts & DaemonOpts) => {
        const client = await connectDaemon(opts);
        await forwardCmd(client, server, specs, opts);
      })
    );

  forward
    .command("list")
    .alias("ls")
    .description("List active port forwards")
    .option("--json", "print as JSON")
    .action(
      run(async (opts: { json?: boolean }, cmd: Command) => {
        const client = await connectDaemon(cmd.optsWithGlobals<DaemonOpts>());
        const tunnels = await client.tunnels.list();
        if (opts.json) {
          console.log(JSON.stringify(tunnels, null, 2));
          return;
        }
        if (tunnels.length === 0) {
          console.log(`\n  No active forwards. Start one with ${c.accent("termloop forward")}\n`);
          return;
        }
        printTable(tunnels);
      })
    );

  forward
    .command("stop")
    .description("Stop port forwards")
    .argument("[which...]", "forward ids, local ports, server names, or 'all' — omit to pick")
    .action(
      run(async (which: string[], _opts: unknown, cmd: Command) => {
        const client = await connectDaemon(cmd.optsWithGlobals<DaemonOpts>());
        await stopCmd(client, which);
      })
    );
}

// ── spec parsing ────────────────────────────────────────────────────────────

/** Splits on ":" but keeps bracketed IPv6 hosts ("[::1]") together. */
function splitSpec(spec: string): string[] {
  const parts: string[] = [];
  let cur = "";
  let depth = 0;
  for (const ch of spec) {
    if (ch === "[") depth++;
    if (ch === "]") depth--;
    if (ch === ":" && depth === 0) {
      parts.push(cur);
      cur = "";
    } else cur += ch;
  }
  parts.push(cur);
  return parts.map((x) => x.replace(/^\[(.*)\]$/, "$1"));
}

function parsePort(s: string, what: string, allowZero = false): number {
  const n = Number(s);
  if (!/^\d+$/.test(s) || n > 65535 || (n === 0 && !allowZero)) throw new Error(`Invalid ${what} "${s}"`);
  return n;
}

export function parseSpec(spec: string, expose: boolean): Required<Omit<TunnelInput, "localPort">> & { localPort: number } {
  const parts = splitSpec(spec);
  const def = { bindHost: expose ? "0.0.0.0" : "127.0.0.1", remoteHost: "localhost" };
  switch (parts.length) {
    case 1: {
      const port = parsePort(parts[0], "port");
      return { ...def, localPort: port, remotePort: port };
    }
    case 2:
      return { ...def, localPort: parsePort(parts[0], "local port", true), remotePort: parsePort(parts[1], "remote port") };
    case 3:
      return {
        ...def,
        localPort: parsePort(parts[0], "local port", true),
        remoteHost: parts[1] || "localhost",
        remotePort: parsePort(parts[2], "remote port"),
      };
    case 4:
      return {
        bindHost: parts[0] === "*" || parts[0] === "" ? "0.0.0.0" : parts[0],
        localPort: parsePort(parts[1], "local port", true),
        remoteHost: parts[2] || "localhost",
        remotePort: parsePort(parts[3], "remote port"),
      };
    default:
      throw new Error(`Can't parse forward "${spec}" — expected [bind:]localPort[:remoteHost]:remotePort`);
  }
}

function isLocalPortFree(port: number, host = "127.0.0.1"): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.once("error", () => resolve(false));
    srv.listen(port, host, () => srv.close(() => resolve(true)));
  });
}

// ── forward ─────────────────────────────────────────────────────────────────

const local = (t: { bindHost?: string; localPort?: number }) =>
  `${!t.bindHost || t.bindHost === "127.0.0.1" ? "localhost" : t.bindHost}:${t.localPort || "auto"}`;
const remote = (t: Pick<TunnelInfo, "remoteHost" | "remotePort">) => `${t.remoteHost}:${t.remotePort}`;

export async function forwardCmd(client: TermLoopClient, server: string | undefined, specs: string[], opts: ForwardOpts) {
  if (opts.detach && daemonIsInProcess()) {
    throw new Error(
      "No TermLoop daemon is running for the forward to live in. Start one first (e.g. `termloop --no-open` " +
        "in another terminal, or open the TermLoop app), or drop -d to forward until Ctrl+C."
    );
  }

  const conn = await resolveConnection(client, server, { verb: "forward ports from" });
  const inputs = specs.length ? specs.map((s) => parseSpec(s, !!opts.expose)) : await pickForward(client, conn, !!opts.expose);

  const before = new Set((await client.tunnels.list(conn.id)).map((t) => t.id));
  const started: TunnelInfo[] = [];
  const s = spinner();
  s.start(`Connecting to ${conn.name} (${target(conn)})`);
  for (const input of inputs) {
    try {
      started.push(await client.tunnels.create(conn.id, input));
    } catch (err) {
      // Don't leave the forwards that did start behind when a later one fails.
      for (const t of started) if (!before.has(t.id)) await client.tunnels.stop(t.id).catch(() => {});
      throw new Error(`${local(input)} → ${remote(input)}: ${(err as Error).message}`);
    }
  }
  s.stop(`Forwarding via ${c.bold(conn.name)} ${c.dim(`(${target(conn)})`)}`);

  for (const t of started) {
    const reused = before.has(t.id) ? c.dim("  (already running)") : "";
    const exposed = t.bindHost !== "127.0.0.1" ? c.warn("  ⚠ reachable from your network") : "";
    console.log(`  ${c.accent(local(t).padEnd(22))} →  ${remote(t)}${reused}${exposed}`);
  }

  if (opts.detach) {
    console.log(
      `\n  Running in the background. ${c.dim("See")} ${c.accent("termloop forward ls")}${c.dim(", stop with")} ${c.accent(
        `termloop forward stop ${started.map((t) => t.id).join(" ")}`
      )}\n`
    );
    return;
  }

  console.log(c.dim(`\n  Press Ctrl+C to stop.\n`));
  await watch(client, started, before);
}

/** Interactive: offer the server's listening ports, then a local port. */
async function pickForward(client: TermLoopClient, conn: ServerConnection, expose: boolean): Promise<TunnelInput[]> {
  if (!process.stdin.isTTY) throw new Error("Give at least one port to forward, e.g. `termloop forward <server> 5432`.");

  const s = spinner();
  s.start(`Looking for listening ports on ${conn.name}`);
  let ports: Awaited<ReturnType<TermLoopClient["tunnels"]["remotePorts"]>> = [];
  try {
    ports = await client.tunnels.remotePorts(conn.id);
    s.stop(`${ports.length} listening port${ports.length === 1 ? "" : "s"} on ${conn.name}`);
  } catch (err) {
    s.error(`Couldn't list ports: ${(err as Error).message}`);
  }

  const MANUAL = "manual";
  const picked = orExit(
    await p.autocomplete<string>({
      message: "Which remote port?",
      placeholder: "Type to filter...",
      maxItems: 12,
      options: [
        ...ports.map((x) => ({
          value: String(x.port),
          label: `${String(x.port).padEnd(6)}${x.process ?? ""}`,
          hint: x.address,
        })),
        { value: MANUAL, label: c.success("Enter host:port manually…") },
      ],
    })
  );

  let remoteHost = "localhost";
  let remotePort: number;
  if (picked === MANUAL) {
    const v = orExit(
      await p.text({
        message: "Remote host:port (as seen from the server)",
        placeholder: "localhost:8080  or  db.internal:5432",
        validate: (v) => {
          try {
            const parts = splitSpec(v ?? "");
            parsePort(parts[parts.length - 1], "port");
            return undefined;
          } catch (err) {
            return (err as Error).message;
          }
        },
      })
    );
    const parts = splitSpec(v.trim());
    remotePort = Number(parts.pop());
    if (parts.length && parts[0]) remoteHost = parts.join(":");
  } else {
    remotePort = Number(picked);
    // Services bound to one specific non-loopback address aren't reachable via "localhost".
    const addr = ports.find((x) => x.port === remotePort)?.address;
    if (addr && !["*", "0.0.0.0", "::", "127.0.0.1", "::1", "localhost"].includes(addr)) remoteHost = addr;
  }

  const bindHost = expose ? "0.0.0.0" : "127.0.0.1";
  const suggested = (await isLocalPortFree(remotePort, bindHost)) ? String(remotePort) : "0";
  const localPort = Number(
    orExit(
      await p.text({
        message: "Local port",
        initialValue: suggested,
        placeholder: "0 = any free port",
        validate: (v) => {
          try {
            parsePort((v ?? "").trim(), "port", true);
            return undefined;
          } catch (err) {
            return (err as Error).message;
          }
        },
      })
    ).trim()
  );

  return [{ bindHost, localPort, remoteHost, remotePort }];
}

/** Foreground mode: report activity and errors until Ctrl+C, then stop what we started. */
async function watch(client: TermLoopClient, tunnels: TunnelInfo[], preexisting: Set<string>): Promise<void> {
  const last = new Map(tunnels.map((t) => [t.id, t]));
  let stopping = false;

  const stop = async () => {
    if (stopping) return;
    stopping = true;
    const ours = tunnels.filter((t) => !preexisting.has(t.id));
    await Promise.all(ours.map((t) => client.tunnels.stop(t.id).catch(() => {})));
    console.log(`\n  ${c.success("✔")} Stopped ${ours.length} forward${ours.length === 1 ? "" : "s"}.`);
    process.exit(0);
  };
  // SIGHUP = the terminal was closed; don't leave the forward running in the daemon.
  for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"] as const) process.on(sig, stop);

  for (;;) {
    await new Promise((r) => setTimeout(r, 1000));
    if (stopping) return;

    let now: TunnelInfo[];
    try {
      now = await client.tunnels.list();
    } catch {
      throw new Error("Lost contact with the TermLoop daemon — its forwards have stopped.");
    }

    for (const prev of [...last.values()]) {
      const cur = now.find((t) => t.id === prev.id);
      const label = c.accent(String(prev.localPort).padStart(5));
      if (!cur) {
        console.log(`  ${label}  ${c.warn("stopped elsewhere")}`);
        last.delete(prev.id);
        continue;
      }
      const opened = cur.totalConnections - prev.totalConnections;
      if (opened > 0) {
        console.log(
          `  ${label}  ${opened} new connection${opened === 1 ? "" : "s"} ${c.dim(
            `· ${cur.activeConnections} open · ↓ ${formatBytes(cur.bytesIn)} ↑ ${formatBytes(cur.bytesOut)}`
          )}`
        );
      }
      if (cur.lastError && cur.lastError !== prev.lastError) console.log(`  ${label}  ${c.error(cur.lastError)}`);
      last.set(cur.id, cur);
    }
    if (last.size === 0) {
      console.log(c.dim("  All forwards were stopped."));
      return;
    }
  }
}

// ── ls / stop ───────────────────────────────────────────────────────────────

export function printTable(tunnels: TunnelInfo[]): void {
  const rows = tunnels.map((t) => ({
    id: t.id,
    server: t.connectionName,
    local: local(t),
    remote: remote(t),
    conns: `${t.activeConnections}/${t.totalConnections}`,
    traffic: `↓${formatBytes(t.bytesIn)} ↑${formatBytes(t.bytesOut)}`,
    err: t.lastError ?? "",
  }));
  const w = (k: keyof (typeof rows)[number], min: number) => Math.max(min, ...rows.map((r) => r[k].length));
  const [wi, ws, wl, wr, wc, wt] = [w("id", 2), w("server", 6), w("local", 5), w("remote", 6), w("conns", 5), w("traffic", 7)];
  console.log(
    `\n${c.dim(
      `  ${"ID".padEnd(wi)}  ${"SERVER".padEnd(ws)}  ${"LOCAL".padEnd(wl)}  ${"REMOTE".padEnd(wr)}  ${"CONNS".padEnd(wc)}  ${"TRAFFIC".padEnd(wt)}`
    )}`
  );
  for (const r of rows) {
    console.log(
      `  ${c.dim(r.id.padEnd(wi))}  ${c.bold(r.server.padEnd(ws))}  ${c.accent(r.local.padEnd(wl))}  ${r.remote.padEnd(wr)}  ${r.conns.padEnd(wc)}  ${r.traffic.padEnd(wt)}  ${c.error(r.err)}`
    );
  }
  console.log();
}

export async function stopCmd(client: TermLoopClient, which: string[]): Promise<void> {
  const all = await client.tunnels.list();
  if (all.length === 0) {
    console.log("  No active forwards.");
    return;
  }

  let chosen: TunnelInfo[];
  if (which.length === 0) {
    if (!process.stdin.isTTY) throw new Error("Say which forwards to stop: ids, local ports, server names, or 'all'.");
    const ids = orExit(
      await p.multiselect<string>({
        message: "Stop which forwards? (space to select)",
        options: all.map((t) => ({ value: t.id, label: `${local(t)} → ${remote(t)}`, hint: t.connectionName })),
        required: true,
      })
    );
    chosen = all.filter((t) => ids.includes(t.id));
  } else if (which.includes("all")) {
    chosen = all;
  } else {
    chosen = [];
    for (const w of which) {
      const q = w.toLowerCase();
      const hits = all.filter(
        (t) => t.id === w || String(t.localPort) === w || t.connectionName.toLowerCase() === q || t.connectionId === w
      );
      if (hits.length === 0) throw new Error(`No active forward matches "${w}". See \`termloop forward ls\`.`);
      for (const h of hits) if (!chosen.includes(h)) chosen.push(h);
    }
  }

  for (const t of chosen) {
    await client.tunnels.stop(t.id);
    console.log(`  ${c.success("✔")} Stopped ${local(t)} → ${remote(t)} ${c.dim(`(${t.connectionName})`)}`);
  }
}

