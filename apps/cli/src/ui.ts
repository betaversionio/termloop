import { isCancel, cancel, spinner as clackSpinner } from "@clack/prompts";
import { createClient, type TermLoopClient } from "@termloop/client";
import { ensureDaemon } from "./daemon/ensure.js";

const wrap = (code: number) => (s: string) => `\x1b[${code}m${s}\x1b[0m`;

export const c = {
  cyan: wrap(36),
  green: wrap(32),
  red: wrap(31),
  yellow: wrap(33),
  dim: wrap(2),
  bold: wrap(1),
};

/** Unwraps a clack prompt result, exiting cleanly if the user pressed Ctrl+C / Esc. */
export function orExit<T>(value: T | symbol): Exclude<T, symbol> {
  if (isCancel(value)) {
    cancel("Cancelled.");
    process.exit(0);
  }
  return value as Exclude<T, symbol>;
}

export interface DaemonOpts {
  daemonPort: string;
}

export async function connectDaemon(opts: DaemonOpts): Promise<TermLoopClient> {
  return createClient({ baseUrl: await ensureDaemon(parseInt(opts.daemonPort)) });
}

/** Runs a command body and always exits — the daemon may be hosted in this process,
 * and its HTTP server would otherwise keep the CLI alive after we're done. */
export function run<A extends unknown[]>(fn: (...args: A) => Promise<void>) {
  return async (...args: A) => {
    try {
      await fn(...args);
      process.exit(process.exitCode ?? 0);
    } catch (err) {
      if (process.stdin.isTTY) process.stdin.setRawMode(false);
      const message = err instanceof Error ? err.message : String(err);
      // End a still-spinning spinner with the error, instead of leaving clack to print
      // its generic "Canceled" when the process exits underneath it.
      if (activeSpinner) {
        activeSpinner.error(message);
        activeSpinner = null;
      } else {
        console.error(`\n  ${c.red("✖")} ${message}\n`);
      }
      process.exit(1);
    }
  };
}

type Spinner = ReturnType<typeof clackSpinner>;
let activeSpinner: Spinner | null = null;

/** A clack spinner that `run()` knows about, so an uncaught error ends it cleanly. */
export function spinner(): Spinner {
  const s = clackSpinner();
  const done = <F extends (msg?: string) => void>(fn: F) =>
    ((msg?: string) => {
      if (activeSpinner === wrapped) activeSpinner = null;
      fn(msg);
    }) as F;
  const wrapped: Spinner = {
    ...s,
    start: (msg) => {
      activeSpinner = wrapped;
      s.start(msg);
    },
    message: (msg) => s.message(msg),
    stop: done(s.stop),
    error: done(s.error),
    cancel: done(s.cancel),
    clear: () => {
      if (activeSpinner === wrapped) activeSpinner = null;
      s.clear();
    },
    get isCancelled() {
      return s.isCancelled;
    },
  };
  return wrapped;
}

/** Quotes a value for display in a copy-pasteable shell command. */
export function shellQuote(s: string): string {
  return /^[\w.@:/-]+$/.test(s) ? s : `'${s.replace(/'/g, `'\\''`)}'`;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let v = n / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}
