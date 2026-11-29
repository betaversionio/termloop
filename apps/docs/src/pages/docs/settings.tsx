import { Link } from "react-router";
import { H2 } from "@/components/ui";

export default function Settings() {
  return (
    <>
      <p>Open <strong>Settings</strong> from the home sidebar.</p>
      <H2>Appearance</H2>
      <p>Choose <strong>Light</strong>, <strong>Dark</strong> or <strong>System</strong> (follows your OS).</p>
      <H2>Terminal</H2>
      <p>
        Pick a terminal theme from live previews, a font and a size, with a preview of the result. Changes apply to every
        open terminal right away. See <Link to="/docs/terminal">Terminal</Link>.
      </p>
      <H2>MCP server</H2>
      <p>
        Ready-to-copy setup for Claude Code, Codex and other MCP clients. See <Link to="/docs/mcp">MCP & AI clients</Link>.
      </p>
      <H2>About</H2>
      <p>The installed version and links to the project.</p>
    </>
  );
}
