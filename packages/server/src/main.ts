import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { WsAdapter } from "@nestjs/platform-ws";
import { RequestMethod } from "@nestjs/common";
import type { NestExpressApplication } from "@nestjs/platform-express";
import type { Express } from "express";
import type { Server } from "http";
import { AppModule } from "./app.module.js";
import { accessMiddleware, configureAccess, verifyUpgrade } from "./security/access.js";

/** Terminal WebSockets get the same Host / Origin / token checks as HTTP requests. */
class GuardedWsAdapter extends WsAdapter {
  create(port: number, options?: Record<string, any>) {
    return super.create(port, {
      ...options,
      verifyClient: (info: { req: import("http").IncomingMessage }) => verifyUpgrade(info.req),
    });
  }
}

/** Default listen address: this machine only. Expose with --host (or HOST) explicitly. */
export const DEFAULT_HOST = "127.0.0.1";

// MCP clients (e.g. `claude mcp add termloop http://localhost:<port>/mcp`) expect the
// endpoint at a plain path, not nested under the REST API's /api prefix.
const GLOBAL_PREFIX_OPTIONS = { exclude: [{ path: "mcp", method: RequestMethod.ALL }] };

export async function createApp(
  port = 3721,
  host = DEFAULT_HOST,
): Promise<{ app: Express; server: Server; port: number; host: string; token: string; init: () => Promise<void> }> {
  const { token } = configureAccess(host);
  // No CORS: only TermLoop's own pages (same origin) may call the API from a browser.
  const nestApp = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger: false,
  });

  nestApp.setGlobalPrefix("api", GLOBAL_PREFIX_OPTIONS);
  nestApp.useWebSocketAdapter(new GuardedWsAdapter(nestApp));
  // Before everything else: API, MCP, static files and the SPA fallback.
  nestApp.use(accessMiddleware);

  const expressApp = nestApp.getHttpAdapter().getInstance() as Express;
  const httpServer = nestApp.getHttpServer() as Server;

  return {
    app: expressApp,
    server: httpServer,
    port,
    host,
    token,
    init: () => nestApp.init().then(() => undefined),
  };
}

export async function startServer(port = 3721, host = process.env.TERMLOOP_HOST || DEFAULT_HOST) {
  configureAccess(host);
  const nestApp = await NestFactory.create<NestExpressApplication>(AppModule);

  nestApp.setGlobalPrefix("api", GLOBAL_PREFIX_OPTIONS);
  nestApp.useWebSocketAdapter(new GuardedWsAdapter(nestApp));
  nestApp.use(accessMiddleware);

  await nestApp.listen(port, host);
  console.log(`TermLoop server running on http://localhost:${port} (listening on ${host})`);

  return nestApp.getHttpServer();
}

// Direct execution
const isDirectRun =
  process.argv[1] &&
  (process.argv[1].endsWith("main.ts") || process.argv[1].endsWith("main.js"));

if (isDirectRun) {
  startServer(3721);
}
