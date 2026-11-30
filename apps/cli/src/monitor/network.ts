import type { NetworkStats, RemotePort, ServerConnection, TermLoopClient } from "@termloop/client";
import { liveScreen, poll } from "../screen.js";
import { c, padEnd, padStart, sparkline, sym, table, truncate } from "../theme.js";
import { formatBytes, spinner } from "../ui.js";
import {
  computeRates,
  fmtAge,
  intervalMs,
  isInteresting,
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

export interface NetOpts extends MonitorOpts {
  all?: boolean;
}

interface State {
  net: NetworkStats | null;
  netAt: number;
  rates: Map<string, IfaceRate>;
  rxHist: number[];
  txHist: number[];
  ports: RemotePort[] | null;
  portsAt: number;
  error: string | null;
  updatedAt: number;
  showAll: boolean;
}

const STATE_ORDER = ["established", "listen", "time-wait", "close-wait", "syn-sent", "syn-recv", "fin-wait-1", "fin-wait-2"];

async function sample(client: TermLoopClient, conn: ServerConnection, s: State): Promise<void> {
  try {
    const net = await client.stats.network(conn.id);
    const now = Date.now();
    if (s.net) {
      s.rates = computeRates(s.net, net, now - s.netAt);
      const t = totalRate(net, s.rates);
      push(s.rxHist, t.rx);
      push(s.txHist, t.tx);
    }
    s.net = net;
    s.netAt = now;
    s.updatedAt = now;
    s.error = null;
  } catch (err) {
    s.error = (err as Error).message;
  }
  // Listening ports change rarely; refresh every 15s.
  if (Date.now() - s.portsAt > 15000) {
    s.portsAt = Date.now();
    s.ports = await client.tunnels.remotePorts(conn.id).catch(() => s.ports);
  }
}

function stateColor(state: string | undefined): (x: string) => string {
  if (state === "UP") return c.success;
  if (state === "DOWN") return c.error;
  return c.dim;
}

function render(conn: ServerConnection, s: State, cols: number, rows: number, live: boolean): string[] {
  const L: string[] = [];
  L.push(titleLine("Network", conn, cols));
  L.push("");
  if (!s.net) {
    L.push(s.error ? ` ${c.error(sym.fail)} ${s.error}` : ` ${c.dim("Reading network counters…")}`);
    return L;
  }

  // ── Throughput graph
  const total = totalRate(s.net, s.rates);
  const graphW = Math.max(10, Math.min(cols - 34, 90));
  const peak = Math.max(1024, ...s.rxHist, ...s.txHist);
  L.push(sectionTitle("Throughput", live ? `all interfaces · peak ${rate(peak)}` : "all interfaces"));
  const hasRate = s.rates.size > 0;
  L.push(
    `  ${c.info(`${sym.down} in  `)} ${padStart(hasRate ? rate(total.rx) : "…", 11)}  ${
      live ? sparkline(s.rxHist, graphW, peak, c.info) : ""
    }`
  );
  L.push(
    `  ${c.violet(`${sym.up} out `)} ${padStart(hasRate ? rate(total.tx) : "…", 11)}  ${
      live ? sparkline(s.txHist, graphW, peak, c.violet) : ""
    }`
  );
  L.push("");

  // ── Interfaces
  const shown = s.net.interfaces
    .filter((i) => s.showAll || isInteresting(i))
    .sort((a, b) => b.rxBytes + b.txBytes - (a.rxBytes + a.txBytes));
  const hidden = s.net.interfaces.length - shown.length;
  L.push(sectionTitle("Interfaces", hidden ? `${hidden} virtual hidden${live ? " · press a to show" : " · --all to show"}` : undefined));
  const rows_ = shown.map((i) => {
    const r = s.rates.get(i.name);
    const v4 = i.addresses.filter((a) => !a.includes(":"));
    const v6 = i.addresses.filter((a) => a.includes(":") && !a.startsWith("fe80"));
    const addr = [...v4, ...v6];
    return [
      c.bold(i.name),
      stateColor(i.state)(i.state ?? "—"),
      addr.length ? c.accent(addr[0]) + (addr.length > 1 ? c.dim(` +${addr.length - 1}`) : "") : c.dim("—"),
      r ? c.info(rate(r.rx)) : c.dim("…"),
      r ? c.violet(rate(r.tx)) : c.dim("…"),
      c.dim(`${formatBytes(i.rxBytes)} / ${formatBytes(i.txBytes)}`),
      i.rxErrors + i.txErrors ? c.warn(String(i.rxErrors + i.txErrors)) : c.dim("0"),
    ];
  });
  if (rows_.length) {
    L.push(
      ...table(rows_, {
        head: ["NAME", "STATE", "ADDRESS", `${sym.down} IN`, `${sym.up} OUT`, "TOTAL IN / OUT", "ERRS"],
        right: [3, 4, 6],
      }).split("\n")
    );
  } else {
    L.push(c.dim("  No interfaces reported."));
  }
  L.push("");

  // ── TCP
  const tcp = s.net.tcp;
  const states = Object.keys(tcp).sort((a, b) => {
    const ia = STATE_ORDER.indexOf(a);
    const ib = STATE_ORDER.indexOf(b);
    return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
  });
  L.push(sectionTitle("TCP sockets"));
  L.push(
    states.length
      ? "  " +
          states
            .map((k) => `${k === "established" ? c.success(c.bold(tcp[k])) : c.bold(tcp[k])} ${c.dim(k)}`)
            .join(c.dim("  ·  "))
      : c.dim("  (ss/netstat not available)")
  );
  L.push("");

  // ── Listening ports, as a grid
  L.push(sectionTitle("Listening ports", s.ports ? `${s.ports.length}` : undefined));
  if (!s.ports) {
    L.push(c.dim("  …"));
  } else if (!s.ports.length) {
    L.push(c.dim("  none found"));
  } else {
    const cellW = 24;
    const perRow = Math.max(1, Math.floor((cols - 2) / cellW));
    const cells = s.ports.map((p) => {
      const scope = p.address === "127.0.0.1" || p.address === "::1" ? c.dim(" local") : "";
      return padEnd(`${c.accent(padStart(String(p.port), 5))} ${truncate(p.process ?? "", 10)}${scope}`, cellW);
    });
    const maxRows = live ? Math.max(1, rows - L.length - 2) : Infinity;
    for (let i = 0, r = 0; i < cells.length && r < maxRows; i += perRow, r++) {
      L.push("  " + cells.slice(i, i + perRow).join(""));
    }
  }

  if (live) {
    while (L.length < rows - 1) L.push("");
    const status = s.error
      ? c.error(`${sym.fail} ${truncate(s.error, Math.max(10, cols - 50))}`)
      : c.dim(`updated ${fmtAge(Date.now() - s.updatedAt)}`);
    L.push(
      spread(
        keyHints([
          ["q", "quit"],
          ["a", s.showAll ? "hide virtual" : "show all"],
          ["r", "refresh"],
        ]),
        status,
        cols
      )
    );
  }
  return L;
}

export async function networkView(client: TermLoopClient, conn: ServerConnection, opts: NetOpts): Promise<void> {
  const ms = intervalMs(opts);
  const s: State = {
    net: null,
    netAt: 0,
    rates: new Map(),
    rxHist: [],
    txHist: [],
    ports: null,
    portsAt: 0,
    error: null,
    updatedAt: 0,
    showAll: !!opts.all,
  };

  if (opts.once || opts.json || !process.stdout.isTTY) {
    const sp = opts.json ? null : spinner();
    sp?.start(`Measuring network on ${conn.name}`);
    await sample(client, conn, s);
    if (!s.net) throw new Error(s.error ?? "No network data");
    await new Promise((r) => setTimeout(r, 1000));
    await sample(client, conn, s);
    sp?.clear();
    if (opts.json) {
      const rates = Object.fromEntries(s.rates);
      console.log(JSON.stringify({ connection: conn.name, ...s.net, rates, listening: s.ports ?? [] }, null, 2));
      return;
    }
    console.log("\n" + render(conn, s, process.stdout.columns || 100, 0, false).join("\n") + "\n");
    return;
  }

  let screen: ReturnType<typeof liveScreen> | undefined;
  const poller = poll(async () => {
    await sample(client, conn, s);
    screen?.redraw();
  }, ms);
  const ticker = setInterval(() => screen?.redraw(), 1000);
  screen = liveScreen({
    render: (cols, rows) => render(conn, s, cols, rows, true),
    onKey: (k) => {
      if (k === "a") s.showAll = !s.showAll;
      else if (k === "r") {
        s.portsAt = 0;
        poller.now();
      } else return false;
      return true;
    },
  });
  await screen.done;
  poller.stop();
  clearInterval(ticker);
}
