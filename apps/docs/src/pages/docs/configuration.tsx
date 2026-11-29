import { Link } from "react-router";
import { Callout, Code, H2, Table } from "@/components/ui";

export default function Configuration() {
  return (
    <>
      <H2>Port</H2>
      <p>TermLoop listens on <strong>3721</strong> by default.</p>
      <Code>{`termloop --port 8080       # CLI
PORT=8080                  # Docker / environment`}</Code>
      <p>If you change the port, update MCP clients and the Claude Code plugin to the new URL.</p>

      <H2>Where data lives</H2>
      <Table
        head={["Path", "Contents"]}
        rows={[
          [<code>~/.termloop/data.db</code>, "Saved servers, Keychain keys, storage accounts and projects (SQLite)"],
          [<code>~/.termloop/daemon.json</code>, "The running daemon's address, so the CLI, VS Code and the desktop app can find and reuse it"],
        ]}
      />
      <Callout type="warning">
        <code>data.db</code> holds passwords and private keys you've saved. Keep it private, and back it up if you want
        to move to a new machine.
      </Callout>
      <p>In Docker, this folder is <code>/home/termloop/.termloop</code>; mount a volume there.</p>

      <H2>In your browser</H2>
      <p>
        Open tabs, split layouts, terminal appearance and the light/dark theme are saved per browser, so they come back
        after a reload.
      </p>

      <H2>Security</H2>
      <ul>
        <li>
          TermLoop has no login of its own, and it listens on all network interfaces, so other devices on your network
          can reach port 3721. Use it on networks you trust, or block the port with your firewall.
        </li>
        <li>Port forwards listen on <code>127.0.0.1</code> unless you choose to expose them.</li>
        <li>If you self-host it for others, put it behind your own authentication. See <Link to="/docs/installation#docker">Docker</Link>.</li>
      </ul>
    </>
  );
}
