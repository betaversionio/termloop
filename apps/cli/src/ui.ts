import { isCancel, cancel, spinner as clackSpinner } from "@clack/prompts";
import { createClient, type TermLoopClient } from "@termloop/client";
import { ensureDaemon } from "./daemon/ensure.js";

export { c } from "./theme.js";
import { c, sym } from "./theme.js";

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
        console.error(`\n  ${c.error(sym.fail)} ${message}\n`);
      }
      process.exit(1);
    }
  };
}

type Spinner = ReturnType<typeof clackSpinner>;
let activeSpinner: Spinner | null = null;

/** A clack spinner that `run()` knows about, so an uncaught error ends it cleanly. */
export function spinner(): Spinner {
  // Piped/redirected output: clack would write every animation frame into it.
  if (!process.stdout.isTTY) return quietSpinner();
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

function quietSpinner(): Spinner {
  const noop = () => {};
  const done = (msg?: string) => {
    if (activeSpinner === wrapped) activeSpinner = null;
    if (msg) console.error(`  ${msg}`);
  };
  const wrapped: Spinner = {
    start: () => {
      activeSpinner = wrapped;
    },
    message: noop,
    stop: (msg?: string) => done(msg),
    error: (msg?: string) => done(msg && `${c.error(sym.fail)} ${msg}`),
    cancel: () => done(),
    clear: () => done(),
    get isCancelled() {
      return false;
    },
  } as Spinner;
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
