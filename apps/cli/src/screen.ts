import { truncate } from "./theme.js";

export interface LiveScreen {
  /** Re-renders now (e.g. after new data arrived). */
  redraw(): void;
  /** Leaves the alternate screen and restores the terminal; resolves `done`. */
  close(): void;
  done: Promise<void>;
}

export interface LiveOptions {
  /** Returns the lines to show; it's given the terminal size and should fit itself to it. */
  render(cols: number, rows: number): string[];
  /** Key handler; return true if it handled the key (then the screen redraws). */
  onKey?(key: string): boolean | void;
}

/**
 * A full-screen, flicker-free view in the terminal's alternate screen (like `top`).
 * q / Esc / Ctrl+C close it; the terminal is restored however the process ends.
 */
export function liveScreen({ render, onKey }: LiveOptions): LiveScreen {
  const { stdin, stdout } = process;
  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error("The live view needs a terminal. Use --once or --json for plain output.");
  }

  let closed = false;
  let resolveDone!: () => void;
  const done = new Promise<void>((r) => (resolveDone = r));

  const restore = () => {
    // Show cursor, leave alternate screen, reset colours.
    stdout.write("\x1b[0m\x1b[?25h\x1b[?1049l");
    if (stdin.isTTY) stdin.setRawMode(false);
  };

  const redraw = () => {
    if (closed) return;
    const cols = stdout.columns || 80;
    const rows = stdout.rows || 24;
    const lines = render(cols, rows).slice(0, rows);
    let out = "\x1b[H";
    for (let i = 0; i < rows; i++) {
      // Clear each line *after* writing it, so unchanged lines don't flash.
      out += truncate(lines[i] ?? "", cols) + "\x1b[K" + (i < rows - 1 ? "\r\n" : "");
    }
    stdout.write(out);
  };

  const onData = (buf: Buffer) => {
    const key = buf.toString();
    if (key === "q" || key === "Q" || key === "\x03" || key === "\x1b") {
      close();
      return;
    }
    if (onKey?.(key)) redraw();
  };

  const close = () => {
    if (closed) return;
    closed = true;
    stdin.off("data", onData);
    stdout.off("resize", redraw);
    process.off("exit", restore);
    stdin.pause();
    restore();
    resolveDone();
  };

  stdout.write("\x1b[?1049h\x1b[?25l\x1b[2J");
  stdin.setRawMode(true);
  stdin.resume();
  stdin.on("data", onData);
  stdout.on("resize", redraw);
  // Errors elsewhere call process.exit(); never leave the user in the alternate screen.
  process.on("exit", restore);
  redraw();

  return { redraw, close, done };
}

/** Calls `tick` now and then every `ms` (waiting for each run to finish) until `stop()` . */
export function poll(tick: () => Promise<void>, ms: number): { stop(): void; now(): void } {
  let timer: NodeJS.Timeout | undefined;
  let stopped = false;
  let running = false;
  const loop = async () => {
    if (stopped || running) return;
    running = true;
    clearTimeout(timer);
    try {
      await tick();
    } finally {
      running = false;
      if (!stopped) timer = setTimeout(loop, ms);
    }
  };
  void loop();
  return {
    stop: () => {
      stopped = true;
      clearTimeout(timer);
    },
    now: () => void loop(),
  };
}
