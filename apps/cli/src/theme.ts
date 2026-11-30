/**
 * Terminal theme: TermLoop's brand palette (packages/brand/theme.css), rendered at whatever
 * colour depth the terminal supports — 24-bit, 256 colours, the basic 16, or none.
 *
 * Honours NO_COLOR (https://no-color.org) and FORCE_COLOR, and turns colour off when
 * stdout isn't a terminal so piped output stays clean.
 */

type Level = 0 | 1 | 2 | 3; // none, 16, 256, truecolor

function detectLevel(): Level {
  const env = process.env;
  if ("NO_COLOR" in env && env.NO_COLOR !== "") return 0;
  const force = env.FORCE_COLOR;
  if (force !== undefined) {
    if (force === "0" || force === "false") return 0;
    if (force === "3") return 3;
    if (force === "2") return 2;
    if (force === "1" || force === "true" || force === "") return 1;
  } else if (!process.stdout.isTTY || env.TERM === "dumb") {
    return 0;
  }
  if (env.COLORTERM === "truecolor" || env.COLORTERM === "24bit") return 3;
  // Terminals that support truecolor but don't always advertise it.
  if (["iTerm.app", "WezTerm", "vscode", "ghostty"].includes(env.TERM_PROGRAM ?? "")) return 3;
  if (env.WT_SESSION) return 3; // Windows Terminal
  if (/-256(color)?$/.test(env.TERM ?? "")) return 2;
  return force !== undefined ? 1 : process.platform === "win32" ? 3 : 1;
}

export const colorLevel: Level = detectLevel();

type Rgb = readonly [number, number, number];

function hex(h: string): Rgb {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbTo256([r, g, b]: Rgb): number {
  if (r === g && g === b) {
    if (r < 8) return 16;
    if (r > 248) return 231;
    return Math.round(((r - 8) / 247) * 24) + 232;
  }
  const q = (v: number) => Math.round((v / 255) * 5);
  return 16 + 36 * q(r) + 6 * q(g) + q(b);
}

function fg(rgb: Rgb, basic: number): [string, string] {
  if (colorLevel === 3) return [`38;2;${rgb[0]};${rgb[1]};${rgb[2]}`, "39"];
  if (colorLevel === 2) return [`38;5;${rgbTo256(rgb)}`, "39"];
  return [String(basic), "39"];
}

function bg(rgb: Rgb, basic: number): [string, string] {
  if (colorLevel === 3) return [`48;2;${rgb[0]};${rgb[1]};${rgb[2]}`, "49"];
  if (colorLevel === 2) return [`48;5;${rgbTo256(rgb)}`, "49"];
  return [String(basic + 10), "49"];
}

export type Style = (s: string | number) => string;

function style([open, close]: [string, string]): Style {
  if (colorLevel === 0) return (s) => String(s);
  const o = `\x1b[${open}m`;
  const cl = `\x1b[${close}m`;
  // Re-open after any nested reset of the same kind so colours nest properly.
  return (s) => {
    const str = String(s);
    return o + (str.includes(cl) ? str.replaceAll(cl, cl + o) : str) + cl;
  };
}

/** Brand colours (hex values match packages/brand/theme.css). */
export const palette = {
  brand: hex("#F59E0B"), //    --primary: 38 92% 50%  (amber)
  brandSoft: hex("#FCD34D"),
  success: hex("#22C55E"),
  error: hex("#EF4444"), //    --destructive: 0 84% 60%
  warn: hex("#FB923C"),
  info: hex("#38BDF8"),
  violet: hex("#A78BFA"),
  muted: hex("#8A8A8A"),
  track: hex("#3A3A3A"),
} as const;

export const c = {
  /** TermLoop amber — titles, the logo, primary highlights. */
  brand: style(fg(palette.brand, 33)),
  /** Highlighted values the user may copy: commands, names, ports, URLs. */
  accent: style(fg(palette.brand, 33)),
  soft: style(fg(palette.brandSoft, 93)),
  success: style(fg(palette.success, 32)),
  error: style(fg(palette.error, 31)),
  warn: style(fg(palette.warn, 33)),
  info: style(fg(palette.info, 36)),
  violet: style(fg(palette.violet, 35)),
  /** Secondary text. A real grey rather than SGR "dim", which some terminals render invisibly. */
  dim: colorLevel >= 2 ? style(fg(palette.muted, 90)) : style(["2", "22"]),
  track: colorLevel >= 2 ? style(fg(palette.track, 90)) : style(["2", "22"]),
  bold: style(["1", "22"]),
  inverse: style(["7", "27"]),
  /** Black-on-amber badge, e.g. the ◆ TermLoop header. */
  badge: (s: string | number) =>
    colorLevel === 0 ? `[${s}]` : style(bg(palette.brand, 43))(style(fg(hex("#0A0A0A"), 30))(` ${s} `)),
};

export const sym = {
  logo: "◆",
  ok: "✔",
  fail: "✖",
  warn: "▲",
  info: "●",
  arrow: "→",
  up: "↑",
  down: "↓",
  bullet: "•",
};

// ── Layout helpers (ANSI-aware) ──────────────────────────────────────────────

const ANSI = /\x1b\[[0-9;]*m/g;

export function stripAnsi(s: string): string {
  return s.replace(ANSI, "");
}

export function visibleLength(s: string): number {
  return [...stripAnsi(s)].length;
}

export function padEnd(s: string, width: number): string {
  return s + " ".repeat(Math.max(0, width - visibleLength(s)));
}

export function padStart(s: string, width: number): string {
  return " ".repeat(Math.max(0, width - visibleLength(s))) + s;
}

/** Cuts `s` to `width` visible characters, keeping escape codes intact and closing them. */
export function truncate(s: string, width: number, ellipsis = "…"): string {
  if (visibleLength(s) <= width) return s;
  let out = "";
  let seen = 0;
  const limit = Math.max(0, width - ellipsis.length);
  for (let i = 0; i < s.length; ) {
    if (s[i] === "\x1b") {
      const m = /^\x1b\[[0-9;]*m/.exec(s.slice(i));
      if (m) {
        out += m[0];
        i += m[0].length;
        continue;
      }
    }
    const ch = String.fromCodePoint(s.codePointAt(i)!);
    if (seen < limit) out += ch;
    seen++;
    i += ch.length;
  }
  return out + ellipsis + (colorLevel ? "\x1b[0m" : "");
}

/** Green → amber → red as a value climbs, for usage gauges. */
export function levelColor(percent: number): Style {
  return percent >= 90 ? c.error : percent >= 70 ? c.warn : c.success;
}

/** A horizontal gauge: ━━━━━━━━──── 62% */
export function bar(percent: number, width: number, color: Style = levelColor(percent)): string {
  const p = Math.max(0, Math.min(100, percent));
  const eighths = Math.round((p / 100) * width * 8);
  const full = Math.floor(eighths / 8);
  const partial = eighths % 8;
  const blocks = ["", "▏", "▎", "▍", "▌", "▋", "▊", "▉"];
  const filled = "█".repeat(full) + (partial ? blocks[partial] : "");
  const empty = width - full - (partial ? 1 : 0);
  return color(filled) + c.track("░".repeat(Math.max(0, empty)));
}

const SPARK = "▁▂▃▄▅▆▇█";

/** A one-line chart of recent values, newest on the right. */
export function sparkline(values: number[], width: number, max?: number, color: Style = c.brand): string {
  const v = values.slice(-width);
  const top = max ?? Math.max(1, ...v);
  const line = v.map((x) => SPARK[Math.min(7, Math.max(0, Math.round((x / top) * 7)))]).join("");
  return c.track("▁".repeat(width - v.length)) + color(line);
}

/** "◆ TermLoop  <title>" — the header used by every command. */
export function header(title?: string): string {
  return `${c.brand(c.bold(`${sym.logo} TermLoop`))}${title ? `  ${c.dim("›")}  ${c.bold(title)}` : ""}`;
}

export function formatDuration(seconds: number): string {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (d) return `${d}d ${h}h`;
  if (h) return `${h}h ${m}m`;
  return `${m}m`;
}

/** Simple aligned table. Columns are padded to the widest cell; `right` aligns numbers. */
export function table(
  rows: string[][],
  { head, right = [], gap = 2, indent = 2 }: { head?: string[]; right?: number[]; gap?: number; indent?: number } = {}
): string {
  const all = head ? [head, ...rows] : rows;
  const widths = all[0]?.map((_, i) => Math.max(...all.map((r) => visibleLength(r[i] ?? "")))) ?? [];
  const fmt = (r: string[]) =>
    " ".repeat(indent) +
    r
      .map((cell, i) =>
        i === r.length - 1 && !right.includes(i)
          ? cell
          : right.includes(i)
            ? padStart(cell, widths[i])
            : padEnd(cell, widths[i])
      )
      .join(" ".repeat(gap));
  const lines = rows.map(fmt);
  return (head ? [c.dim(stripAnsi(fmt(head))), ...lines] : lines).join("\n");
}
