import { Link } from "react-router";
import { Callout, Code, H2, Table } from "@/components/ui";

export default function Mcp() {
  return (
    <>
      <p>
        TermLoop has a built-in <strong>MCP server</strong>, so AI coding clients like Claude Code and Codex can list your
        servers, run commands, read and write files and check stats, using the connections you've already saved.
      </p>

      <H2>Connect Claude Code</H2>
      <p>With TermLoop running:</p>
      <Code>claude mcp add --transport http termloop http://localhost:3721/mcp</Code>
      <p>
        <Link to="/docs/settings">Settings → MCP server</Link> shows this command with your actual address, ready to
        copy. No auth token is needed.
      </p>

      <H2>Other clients</H2>
      <p>
        Point any client that speaks MCP over HTTP at <code>http://localhost:3721/mcp</code>. For clients that start MCP
        servers themselves over stdio, use <code>termloop mcp</code> as the command.
      </p>

      <H2>Claude Code plugin</H2>
      <p>
        The repo's <code>claude-plugin/</code> bundles the MCP server with a skill that teaches Claude to use it well:
        finding servers by name, when to run commands visibly or in the background, and care with destructive
        operations.
      </p>
      <Code>claude --plugin-dir ./claude-plugin</Code>
      <Callout type="note">The plugin connects to a running TermLoop; it doesn't start one. If you changed the port, update the URL in its <code>.mcp.json</code>.</Callout>

      <H2>Tools</H2>
      <Table
        head={["Tool", "What it does"]}
        rows={[
          [<code>list_connections</code>, "Your saved servers"],
          [<code>run_command</code>, "Run a command on a server"],
          [<code>open_terminal</code>, "Open a live terminal session"],
          [<code>list_sessions</code>, "Running terminal sessions"],
          [<code>read_file</code> , "Read a file over SFTP"],
          [<code>write_file</code>, "Write a file over SFTP"],
          [<code>get_stats</code>, "CPU, memory, disk and load"],
        ]}
      />

      <H2>In VS Code</H2>
      <p>The <Link to="/docs/vscode">VS Code extension</Link> has an MCP view with the same connect commands.</p>
    </>
  );
}
