import { StringDecoder } from "string_decoder";
import type { ServerConnection, TermLoopClient } from "@termloop/client";
import { c } from "../ui.js";

/**
 * Opens a shell on `conn` through the daemon and wires it to this process's TTY,
 * resolving once the remote shell exits (or the socket drops).
 */
export async function runInteractiveSession(client: TermLoopClient, conn: ServerConnection): Promise<void> {
  const { stdin, stdout } = process;

  if (!stdin.isTTY || !stdout.isTTY) {
    throw new Error("An interactive SSH session needs a TTY (stdin and stdout must be a terminal).");
  }

  stdout.write(c.dim(`  Connecting to ${c.bold(conn.name)} (${target(conn)})...\n\n`));

  const handle = await client.terminal.open(conn.id, {
    cols: stdout.columns || 80,
    rows: stdout.rows || 24,
  });

  await new Promise<void>((resolve) => {
    // Multi-byte input (e.g. pasted UTF-8) can arrive split across chunks.
    const decoder = new StringDecoder("utf8");
    let done = false;

    const onInput = (chunk: Buffer) => {
      const data = decoder.write(chunk);
      if (data) handle.write(data);
    };
    const onResize = () => handle.resize(stdout.columns || 80, stdout.rows || 24);

    const finish = () => {
      if (done) return;
      done = true;
      stdin.off("data", onInput);
      stdout.off("resize", onResize);
      if (stdin.isTTY) stdin.setRawMode(false);
      stdin.pause();
      handle.close();
      resolve();
    };

    handle.onData((data) => stdout.write(data));
    handle.onClose(finish);

    stdin.setRawMode(true);
    stdin.resume();
    stdin.on("data", onInput);
    stdout.on("resize", onResize);
  });

  stdout.write(c.dim(`\n  Connection to ${conn.name} closed.\n`));
}

export function target(conn: Pick<ServerConnection, "username" | "host" | "port">): string {
  return `${conn.username}@${conn.host}${conn.port && conn.port !== 22 ? `:${conn.port}` : ""}`;
}
