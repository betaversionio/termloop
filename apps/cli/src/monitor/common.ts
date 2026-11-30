import type { NetworkInterfaceStats, NetworkStats, ServerConnection } from "@termloop/client";
import { target } from "../ssh/session.js";
import { c, header, padEnd, visibleLength } from "../theme.js";
import { formatBytes } from "../ui.js";

export interface MonitorOpts {
  once?: boolean;
  json?: boolean;
  interval: string;
}

export function intervalMs(opts: MonitorOpts): number {
  const s = parseFloat(opts.interval);
  if (!Number.isFinite(s) || s < 0.5) throw new Error(`--interval must be at least 0.5 seconds (got "${opts.interval}")`);
  return s * 1000;
}

/** Left and right text on one line, the right side flush with the edge. */
export function spread(left: string, right: string, cols: number): string {
  const gap = cols - visibleLength(left) - visibleLength(right) - 1;
  return gap >= 1 ? `${left}${" ".repeat(gap)}${right}` : left;
}

/** "◆ TermLoop › Stats › prod                    ubuntu@10.0.0.5:22" */
export function titleLine(view: string, conn: ServerConnection, cols: number, extra?: string): string {
  return spread(
    ` ${header(view)}  ${c.dim("›")}  ${c.accent(c.bold(conn.name))}`,
    `${c.dim(target(conn))}${extra ? c.dim(` · ${extra}`) : ""}`,
    cols
  );
}

export function sectionTitle(title: string, note?: string): string {
  return ` ${c.brand(c.bold(title.toUpperCase()))}${note ? `  ${c.dim(note)}` : ""}`;
}

/** Key hints for the footer: [["q", "quit"], ["c", "sort by cpu"]] */
export function keyHints(hints: [string, string][]): string {
  return " " + hints.map(([k, label]) => `${c.inverse(` ${k} `)} ${c.dim(label)}`).join("  ");
}

export function rate(bytesPerSec: number): string {
  return `${formatBytes(Math.max(0, Math.round(bytesPerSec)))}/s`;
}

export function fmtAge(ms: number): string {
  const s = Math.round(ms / 1000);
  return s < 2 ? "just now" : `${s}s ago`;
}

export { padEnd };

// ── Network rates ───────────────────────────────────────────────────────────

export interface IfaceRate {
  rx: number;
  tx: number;
}

const VIRTUAL = /^(lo$|veth|docker|br-|virbr|cni|flannel|cali|vnet|tap|tun|kube)/;

/** Loopback and container/VM plumbing — its traffic duplicates the physical interfaces'. */
export function isVirtual(i: Pick<NetworkInterfaceStats, "name">): boolean {
  return VIRTUAL.test(i.name);
}

/** Worth showing by default: real interfaces, plus virtual ones that have an address (docker0…). */
export function isInteresting(i: NetworkInterfaceStats): boolean {
  return i.name !== "lo" && (!isVirtual(i) || i.addresses.length > 0);
}

/** Per-interface bytes/sec between two samples (uses the server's uptime clock). */
export function computeRates(prev: NetworkStats | null, cur: NetworkStats, wallMs: number): Map<string, IfaceRate> {
  const out = new Map<string, IfaceRate>();
  if (!prev) return out;
  let dt = cur.uptime - prev.uptime;
  if (!(dt > 0)) dt = wallMs / 1000;
  if (!(dt > 0)) return out;
  for (const i of cur.interfaces) {
    const p = prev.interfaces.find((x) => x.name === i.name);
    if (!p) continue;
    // Counters can wrap or reset (interface restarted) — treat that as no traffic.
    out.set(i.name, {
      rx: i.rxBytes >= p.rxBytes ? (i.rxBytes - p.rxBytes) / dt : 0,
      tx: i.txBytes >= p.txBytes ? (i.txBytes - p.txBytes) / dt : 0,
    });
  }
  return out;
}

/** Total rate across the "real" (non-loopback, non-container) interfaces. */
export function totalRate(cur: NetworkStats, rates: Map<string, IfaceRate>): IfaceRate {
  let rx = 0;
  let tx = 0;
  for (const i of cur.interfaces) {
    if (isVirtual(i)) continue;
    const r = rates.get(i.name);
    if (r) {
      rx += r.rx;
      tx += r.tx;
    }
  }
  return { rx, tx };
}

/** Keeps the last `max` values. */
export function push(hist: number[], v: number, max = 240): void {
  hist.push(v);
  if (hist.length > max) hist.splice(0, hist.length - max);
}
