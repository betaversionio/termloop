import { findRunningDaemon, registerAsDaemon } from "./discover.js";
import { dynamicImport } from "../dynamicImport.js";

let hostedInProcess = false;

/** True if this CLI process started (and therefore hosts) the daemon — it dies when we exit. */
export function daemonIsInProcess(): boolean {
  return hostedInProcess;
}

/** Returns the base URL of a running daemon, starting one in this process if none is reachable. */
export async function ensureDaemon(port: number): Promise<string> {
  // Reuse whatever TermLoop is already up — another terminal, the browser UI, VS Code, Electron.
  const existing = await findRunningDaemon(port);
  if (existing) {
    return `http://localhost:${existing.port}`;
  }

  // Relative to the bundled dist/index.js output, not to this source file's
  // location — everything under src/ compiles into one bundle.
  const { createApp } = await dynamicImport("./server/main.js");
  // Daemons started for CLI commands are always local-only.
  const { server, init } = await createApp(port, "127.0.0.1");
  await init();

  try {
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(port, "127.0.0.1", () => resolve());
    });
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "EADDRINUSE") throw err;
    server.close();
    // Lost a race with another TermLoop starting up, or it was slow to answer the first
    // health check — give it a moment, then use it.
    for (let i = 0; i < 10; i++) {
      const raced = await findRunningDaemon(port);
      if (raced) return `http://localhost:${raced.port}`;
      await new Promise((r) => setTimeout(r, 300));
    }
    throw new Error(
      `Port ${port} is in use by something that isn't a TermLoop server. ` +
        `Stop it, or pick another port with --daemon-port <port>.`
    );
  }

  registerAsDaemon(port);
  hostedInProcess = true;
  return `http://localhost:${port}`;
}
