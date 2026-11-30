import * as p from "@clack/prompts";
import type { ProcessInfo, ServerConnection, TermLoopClient } from "@termloop/client";
import { target } from "../ssh/session.js";
import { c, header, sym, table, truncate } from "../theme.js";
import { formatBytes, orExit, spinner } from "../ui.js";

export interface PsOpts {
  sort?: string;
  limit: string;
  filter?: string;
  json?: boolean;
}

function sortProcs(procs: ProcessInfo[], by = "cpu"): ProcessInfo[] {
  const key = by.toLowerCase();
  if (!["cpu", "mem", "memory", "pid"].includes(key)) throw new Error(`--sort must be cpu, mem or pid (got "${by}")`);
  return [...procs].sort((a, b) =>
    key === "pid" ? a.pid - b.pid : key === "cpu" ? b.cpuPercent - a.cpuPercent : b.memPercent - a.memPercent
  );
}

async function fetchProcs(client: TermLoopClient, conn: ServerConnection, quiet = false): Promise<ProcessInfo[]> {
  const s = quiet ? null : spinner();
  s?.start(`Reading processes on ${conn.name}`);
  const procs = await client.stats.processes(conn.id);
  s?.clear();
  return procs;
}

export async function psCmd(client: TermLoopClient, conn: ServerConnection, opts: PsOpts): Promise<void> {
  const limit = parseInt(opts.limit, 10);
  if (!(limit > 0)) throw new Error(`--limit must be a positive number (got "${opts.limit}")`);
  let procs = sortProcs(await fetchProcs(client, conn, opts.json), opts.sort);
  if (opts.filter) {
    const f = opts.filter.toLowerCase();
    procs = procs.filter((x) => x.command.toLowerCase().includes(f) || x.user.toLowerCase().includes(f) || String(x.pid) === f);
  }
  procs = procs.slice(0, limit);

  if (opts.json) {
    console.log(JSON.stringify(procs, null, 2));
    return;
  }

  console.log(`\n  ${header("Processes")}  ${c.dim("›")}  ${c.accent(c.bold(conn.name))}  ${c.dim(target(conn))}\n`);
  if (!procs.length) {
    console.log(c.dim(opts.filter ? `  No process matches "${opts.filter}".\n` : "  No processes reported.\n"));
    return;
  }
  const cmdW = Math.max(16, (process.stdout.columns || 100) - 52);
  console.log(
    table(
      procs.map((x) => [
        c.dim(String(x.pid)),
        truncate(x.user, 12),
        x.cpuPercent >= 50 ? c.warn(x.cpuPercent.toFixed(1)) : x.cpuPercent.toFixed(1),
        x.memPercent >= 30 ? c.warn(x.memPercent.toFixed(1)) : x.memPercent.toFixed(1),
        formatBytes(x.memoryMB * 1048576),
        c.accent(truncate(x.command, cmdW)),
      ]),
      { head: ["PID", "USER", "CPU%", "MEM%", "RSS", "COMMAND"], right: [0, 2, 3, 4] }
    )
  );
  console.log(
    `\n  ${c.dim(`Top ${procs.length} by ${opts.sort ?? "cpu"}. Live view:`)} ${c.accent(`termloop stats ${conn.name}`)}\n`
  );
}

export interface KillOpts {
  force?: boolean;
  yes?: boolean;
}

export async function killCmd(client: TermLoopClient, conn: ServerConnection, pidArgs: string[], opts: KillOpts) {
  let pids = pidArgs.map((x) => {
    const n = Number(x);
    if (!Number.isInteger(n) || n <= 0) throw new Error(`"${x}" isn't a process id`);
    return n;
  });

  const procs = await fetchProcs(client, conn).catch(() => [] as ProcessInfo[]);
  const byPid = new Map(procs.map((x) => [x.pid, x]));

  if (!pids.length) {
    if (!process.stdin.isTTY) throw new Error("Give the process ids to stop, e.g. `termloop ps kill prod 1234`.");
    const picked = orExit(
      await p.autocompleteMultiselect<string>({
        message: `Which processes on ${conn.name} should be stopped?`,
        placeholder: "Type to filter by name, user or pid…",
        options: sortProcs(procs).map((x) => ({
          value: String(x.pid),
          label: `${x.command}`,
          hint: `pid ${x.pid} · ${x.user} · ${x.cpuPercent.toFixed(1)}% cpu · ${formatBytes(x.memoryMB * 1048576)}`,
        })),
        maxItems: 12,
        required: true,
      })
    );
    pids = picked.map(Number);
  }

  const describe = (pid: number) => {
    const x = byPid.get(pid);
    return x ? `${c.accent(x.command)} ${c.dim(`(pid ${pid}, ${x.user})`)}` : c.accent(`pid ${pid}`);
  };

  const signal = opts.force ? "KILL" : "TERM";
  if (!opts.yes && process.stdin.isTTY) {
    p.log.message(pids.map(describe).join("\n"));
    const ok = orExit(
      await p.confirm({
        message: opts.force
          ? `Force-kill ${pids.length === 1 ? "this process" : `these ${pids.length} processes`} (SIGKILL)? They can't clean up.`
          : `Stop ${pids.length === 1 ? "this process" : `these ${pids.length} processes`} (SIGTERM)?`,
        initialValue: !opts.force,
      })
    );
    if (!ok) return;
  }

  const { code, stderr } = await client.ssh.exec(conn.id, `kill -s ${signal} ${pids.join(" ")}`);
  if (code !== 0) {
    process.exitCode = 1;
    const msg = stderr.trim() || `kill exited with code ${code}`;
    console.error(`\n  ${c.error(sym.fail)} ${msg}`);
    if (/not permitted/i.test(msg)) console.error(c.dim(`    The SSH user can't signal processes owned by other users.`));
    console.error("");
    return;
  }
  console.log(`\n  ${c.success(sym.ok)} Sent SIG${signal} to ${pids.map(describe).join(", ")}`);
  if (!opts.force) console.log(c.dim(`    If it doesn't exit, use --force (SIGKILL).`));
  console.log("");
}
