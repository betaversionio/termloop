import type {
  NetworkStats,
  ProcessInfo,
  ServerConnection,
  ServerStats,
  ServerSystemInfo,
  TermLoopClient,
} from "@termloop/client";
import { liveScreen, poll } from "../screen.js";
import { bar, c, formatDuration, levelColor, padEnd, padStart, sparkline, sym, truncate } from "../theme.js";
import { formatBytes, spinner } from "../ui.js";
import {
  computeRates,
  fmtAge,
  intervalMs,
  keyHints,
  push,
  rate,
  sectionTitle,
  spread,
  titleLine,
  totalRate,
  type IfaceRate,
  type MonitorOpts,
} from "./common.js";

type SortKey = "cpu" | "mem";

interface State {
  info: ServerSystemInfo | null;
  stats: ServerStats | null;
  procs: ProcessInfo[];
  net: NetworkStats | null;
  netAt: number;
  rate: IfaceRate | null;
  cpuHist: number[];
  memHist: number[];
  rxHist: number[];
  txHist: number[];
  error: string | null;
  updatedAt: number;
  sort: SortKey;
  paused: boolean;
}

/** Filesystems that aren't real disks (tmpfs, overlays, snap loop mounts…). */
function isRealDisk(fs: string, mount: string): boolean {
  if (/^(tmpfs|devtmpfs|udev|overlay|none|shm|efivarfs|squashfs)$/.test(fs)) return false;
  if (/^\/dev\/loop/.test(fs)) return false;
  return !/^\/(snap|run|dev|sys|proc)(\/|$)/.test(mount);
}

async function sample(client: TermLoopClient, conn: ServerConnection, s: State): Promise<void> {
  const [stats, procs, net] = await Promise.allSettled([
    client.stats.get(conn.id),
    client.stats.processes(conn.id),
    client.stats.network(conn.id),
  ]);
  if (stats.status === "rejected") {
    s.error = (stats.reason as Error).message;
    return;
  }
  s.error = null;
  s.stats = stats.value;
  s.updatedAt = Date.now();
  push(s.cpuHist, stats.value.cpu.usagePercent);
  push(s.memHist, stats.value.memory.usagePercent);
  if (procs.status === "fulfilled") s.procs = procs.value;
  if (net.status === "fulfilled") {
    const now = Date.now();
    const rates = computeRates(s.net, net.value, now - s.netAt);
    if (s.net) {
      s.rate = totalRate(net.value, rates);
      push(s.rxHist, s.rate.rx);
      push(s.txHist, s.rate.tx);
    }
    s.net = net.value;
    s.netAt = now;
  }
}

function render(conn: ServerConnection, s: State, cols: number, rows: number, live: boolean): string[] {
  const L: string[] = [];
  const st = s.stats;
  L.push(titleLine("Stats", conn, cols, st ? `up ${formatDuration(st.uptime)}` : undefined));

  const sys = s.info
    ? [s.info.distro, s.info.kernel, s.info.architecture]
    : st
      ? [st.os]
      : [];
  if (st) sys.push(`${st.cpu.model.replace(/\s+/g, " ")} × ${st.cpu.cores}`);
  L.push(` ${c.dim([st?.hostname, ...sys].filter(Boolean).join("  ·  "))}`);
  L.push("");

  if (!st) {
    L.push(s.error ? ` ${c.error(sym.fail)} ${s.error}` : ` ${c.dim("Collecting stats…")}`);
    return L;
  }

  const gaugeW = Math.max(10, Math.min(36, cols - 52));
  // A one-sample sparkline is just noise, so snapshots skip them.
  const sparkW = live ? Math.max(0, Math.min(30, cols - gaugeW - 30)) : 0;
  const label = (t: string) => c.bold(padEnd(t, 5));

  const cpu = st.cpu.usagePercent;
  L.push(
    ` ${label("CPU")} ${bar(cpu, gaugeW)} ${levelColor(cpu)(padStart(`${cpu.toFixed(1)}%`, 6))}  ${
      sparkW ? sparkline(s.cpuHist, sparkW, 100, levelColor(cpu)) : ""
    }`
  );
  const mem = st.memory;
  L.push(
    ` ${label("MEM")} ${bar(mem.usagePercent, gaugeW)} ${levelColor(mem.usagePercent)(
      padStart(`${mem.usagePercent}%`, 6)
    )}  ${c.dim(`${formatBytes(mem.usedMB * 1048576)} / ${formatBytes(mem.totalMB * 1048576)}`)}`
  );
  const perCore = (n: number) => {
    const pct = (n / st.cpu.cores) * 100;
    return levelColor(pct)(n.toFixed(2));
  };
  L.push(
    ` ${label("LOAD")} ${st.loadAverage.map(perCore).join("  ")}  ${c.dim(`1 / 5 / 15 min · ${st.cpu.cores} cores`)}`
  );
  if (s.rate) {
    const w = live ? Math.max(0, Math.min(20, Math.floor((cols - 50) / 2))) : 0;
    const peak = Math.max(1, ...s.rxHist, ...s.txHist);
    L.push(
      ` ${label("NET")} ${c.info(`${sym.down} ${padStart(rate(s.rate.rx), 11)}`)} ${
        w ? sparkline(s.rxHist, w, peak, c.info) : ""
      }   ${c.violet(`${sym.up} ${padStart(rate(s.rate.tx), 11)}`)} ${w ? sparkline(s.txHist, w, peak, c.violet) : ""}`
    );
  } else if (s.net) {
    L.push(` ${label("NET")} ${c.dim("measuring…")}`);
  }

  const disks = st.disk.filter((d) => isRealDisk(d.filesystem, d.mount));
  if (disks.length) {
    L.push("");
    L.push(sectionTitle("Disks"));
    const mountW = Math.min(18, Math.max(...disks.map((d) => d.mount.length)));
    for (const d of disks.slice(0, live ? 6 : disks.length)) {
      L.push(
        `  ${padEnd(truncate(d.mount, mountW), mountW)}  ${bar(d.usagePercent, gaugeW - 2)} ${levelColor(d.usagePercent)(
          padStart(`${d.usagePercent}%`, 4)
        )}  ${c.dim(`${d.usedGB} / ${d.totalGB} GB  ${d.filesystem}`)}`
      );
    }
  }

  // Processes fill whatever room is left (minus the footer in live mode).
  const room = live ? rows - L.length - 4 : 10;
  if (room >= 2 && s.procs.length) {
    L.push("");
    L.push(sectionTitle("Processes", `top by ${s.sort === "cpu" ? "CPU" : "memory"}`));
    const sorted = [...s.procs].sort((a, b) =>
      s.sort === "cpu" ? b.cpuPercent - a.cpuPercent : b.memPercent - a.memPercent
    );
    L.push(
      c.dim(`  ${padStart("PID", 7)}  ${padEnd("USER", 10)}  ${padStart("CPU%", 6)}  ${padStart("MEM%", 6)}  ${padStart("RSS", 8)}  COMMAND`)
    );
    for (const p of sorted.slice(0, room - 1)) {
      const cpuS = padStart(p.cpuPercent.toFixed(1), 6);
      const memS = padStart(p.memPercent.toFixed(1), 6);
      L.push(
        `  ${c.dim(padStart(String(p.pid), 7))}  ${padEnd(truncate(p.user, 10), 10)}  ${
          p.cpuPercent >= 50 ? c.warn(cpuS) : s.sort === "cpu" ? c.bold(cpuS) : cpuS
        }  ${p.memPercent >= 30 ? c.warn(memS) : s.sort === "mem" ? c.bold(memS) : memS}  ${padStart(
          formatBytes(p.memoryMB * 1048576),
          8
        )}  ${c.accent(p.command)}`
      );
    }
  }

  if (live) {
    while (L.length < rows - 1) L.push("");
    const status = s.error
      ? c.error(`${sym.fail} ${truncate(s.error, Math.max(10, cols - 60))}`)
      : s.paused
        ? c.warn("paused")
        : c.dim(`updated ${fmtAge(Date.now() - s.updatedAt)}`);
    L.push(
      spread(
        keyHints([
          ["q", "quit"],
          ["c", "cpu"],
          ["m", "memory"],
          ["p", s.paused ? "resume" : "pause"],
          ["r", "refresh"],
        ]),
        status,
        cols
      )
    );
  }
  return L;
}

export async function statsView(
  client: TermLoopClient,
  conn: ServerConnection,
  opts: MonitorOpts & { sort?: string }
): Promise<void> {
  const ms = intervalMs(opts);
  const s: State = {
    info: null,
    stats: null,
    procs: [],
    net: null,
    netAt: 0,
    rate: null,
    cpuHist: [],
    memHist: [],
    rxHist: [],
    txHist: [],
    error: null,
    updatedAt: 0,
    sort: opts.sort === "mem" || opts.sort === "memory" ? "mem" : "cpu",
    paused: false,
  };
  client.stats.systemInfo(conn.id).then(
    (i) => (s.info = i),
    () => {}
  );

  if (opts.once || opts.json || !process.stdout.isTTY) {
    const sp = opts.json ? null : spinner();
    sp?.start(`Reading stats from ${conn.name}`);
    await sample(client, conn, s);
    if (!s.stats) throw new Error(s.error ?? "No stats");
    // A second network sample gives a rate.
    await new Promise((r) => setTimeout(r, 1000));
    const net = await client.stats.network(conn.id).catch(() => null);
    if (net && s.net) s.rate = totalRate(net, computeRates(s.net, net, Date.now() - s.netAt));
    sp?.clear();
    if (opts.json) {
      console.log(
        JSON.stringify(
          { connection: conn.name, systemInfo: s.info, stats: s.stats, network: net ?? s.net, rate: s.rate, processes: s.procs },
          null,
          2
        )
      );
      return;
    }
    console.log("\n" + render(conn, s, process.stdout.columns || 100, 0, false).join("\n") + "\n");
    return;
  }

  let screen: ReturnType<typeof liveScreen> | undefined;
  const poller = poll(async () => {
    if (!s.paused) await sample(client, conn, s);
    screen?.redraw();
  }, ms);
  // Keeps the "updated Ns ago" text honest between samples.
  const ticker = setInterval(() => screen?.redraw(), 1000);

  screen = liveScreen({
    render: (cols, rows) => render(conn, s, cols, rows, true),
    onKey: (k) => {
      if (k === "c") s.sort = "cpu";
      else if (k === "m") s.sort = "mem";
      else if (k === "p" || k === " ") s.paused = !s.paused;
      else if (k === "r") poller.now();
      else return false;
      return true;
    },
  });
  await screen.done;
  poller.stop();
  clearInterval(ticker);
}
