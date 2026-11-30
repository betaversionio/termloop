import * as p from "@clack/prompts";
import type { ExecResult, ServerConnection, TermLoopClient } from "@termloop/client";
import { c, sym } from "../theme.js";
import { orExit } from "../ui.js";

export interface ExecOpts {
  json?: boolean;
}

/**
 * Runs one command on one or more servers. With a single server the output is passed
 * through untouched (so it pipes cleanly) and the exit code is the remote one.
 */
export async function execCmd(
  client: TermLoopClient,
  conns: ServerConnection[],
  commandParts: string[],
  opts: ExecOpts
): Promise<void> {
  let command = commandParts.join(" ").trim();
  if (!command) {
    if (!process.stdin.isTTY) throw new Error("Give a command to run, e.g. `termloop exec prod -- uptime`.");
    command = orExit(
      await p.text({
        message: `Command to run on ${conns.map((x) => x.name).join(", ")}`,
        placeholder: "uptime",
        validate: (v) => (!v?.trim() ? "Enter a command" : undefined),
      })
    ).trim();
  }

  const started = Date.now();
  const results = await Promise.all(
    conns.map(async (conn) => {
      const t0 = Date.now();
      try {
        const r = await client.ssh.exec(conn.id, command);
        return { conn, ...r, ms: Date.now() - t0 };
      } catch (err) {
        return { conn, stdout: "", stderr: "", code: -1, error: (err as Error).message, ms: Date.now() - t0 };
      }
    })
  );

  if (opts.json) {
    console.log(
      JSON.stringify(
        results.map(({ conn, ...r }) => ({ connection: conn.name, ...r })),
        null,
        2
      )
    );
  } else if (results.length === 1) {
    const r = results[0] as ExecResult & { error?: string };
    if (r.error) throw new Error(`${results[0].conn.name}: ${r.error}`);
    process.stdout.write(r.stdout);
    process.stderr.write(r.stderr);
  } else {
    for (const r of results) {
      const failed = "error" in r || r.code !== 0;
      const status = "error" in r ? c.error(r.error!) : r.code === 0 ? c.success(`exit 0`) : c.error(`exit ${r.code}`);
      console.log(
        `\n${failed ? c.error(sym.fail) : c.success(sym.ok)} ${c.accent(c.bold(r.conn.name))}  ${status}  ${c.dim(
          `${(r.ms / 1000).toFixed(1)}s`
        )}`
      );
      const out = (r.stdout + (r.stderr ? c.warn(r.stderr) : "")).replace(/\n$/, "");
      if (out) console.log(out.replace(/^/gm, `${c.track("│")} `));
    }
    const ok = results.filter((r) => !("error" in r) && r.code === 0).length;
    console.log(
      `\n${c.dim(`${ok}/${results.length} succeeded in ${((Date.now() - started) / 1000).toFixed(1)}s`)}\n`
    );
  }

  const worst = results.find((r) => r.code !== 0);
  if (worst) process.exitCode = worst.code > 0 && worst.code < 256 ? worst.code : 1;
}
