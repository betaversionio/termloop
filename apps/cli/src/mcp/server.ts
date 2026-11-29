import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createClient, registerTermLoopTools } from "@termloop/client";
import { ensureDaemon } from "../daemon/ensure.js";

export async function runMcpServer(port: number): Promise<void> {
  const baseUrl = await ensureDaemon(port);
  const client = createClient({ baseUrl });

  const server = new McpServer({ name: "termloop", version: "0.1.0" });
  registerTermLoopTools(server, client);

  await server.connect(new StdioServerTransport());
}
