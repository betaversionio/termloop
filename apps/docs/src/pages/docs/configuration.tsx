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
          [<code>~/.termloop/auth-token</code>, <>The access token for <Link to="/docs/configuration#remote-access">remote access</Link></>],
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
      <p>TermLoop runs shells on your servers, so it only accepts what it should:</p>
      <ul>
        <li>
          <strong>This machine only, by default.</strong> TermLoop listens on <code>127.0.0.1</code>, so other devices
          can't reach it.
        </li>
        <li>
          <strong>Other websites are blocked.</strong> Pages you visit can't call TermLoop's API or open a terminal from
          your browser: only TermLoop's own pages are allowed, and requests that pretend to be for another host name
          (DNS rebinding) are refused.
        </li>
        <li>
          <strong>Local tools need nothing.</strong> The CLI, VS Code, the desktop app and MCP clients on the same machine
          work without a token.
        </li>
        <li>Port forwards listen on <code>127.0.0.1</code> unless you choose to expose them.</li>
      </ul>

      <H2 id="remote-access">Remote access</H2>
      <p>To use TermLoop from another device, start it on all interfaces:</p>
      <Code>termloop --host 0.0.0.0</Code>
      <p>
        Other devices then need the <strong>access token</strong>. TermLoop prints a sign-in link with it at startup; open
        that link, or go to the address and paste the token on the sign-in page. It's remembered for 30 days.
      </p>
      <Table
        head={["Setting", "What it does"]}
        rows={[
          [<code>--host &lt;address&gt;</code>, <>Address to listen on. Default <code>127.0.0.1</code>; <code>0.0.0.0</code> for all interfaces</>],
          [<code>TERMLOOP_HOST</code>, <>Same as <code>--host</code>, as an environment variable</>],
          [<code>TERMLOOP_TOKEN</code>, <>Use your own access token instead of a generated one</>],
          [<code>~/.termloop/auth-token</code>, "The generated token, readable only by you; delete it to get a new one"],
        ]}
      />
      <p>
        Scripts and MCP clients on other machines send the token as <code>Authorization: Bearer &lt;token&gt;</code>.
        TermLoop serves plain HTTP, so across untrusted networks put it behind HTTPS (a reverse proxy) or a VPN.
      </p>
    </>
  );
}
