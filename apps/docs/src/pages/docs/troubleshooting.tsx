import { Link } from "react-router";
import { H2 } from "@/components/ui";

export default function Troubleshooting() {
  return (
    <>
      <H2>“Connection lost” when opening a server</H2>
      <ul>
        <li>The error under <strong>Couldn't reach</strong> is the real SSH error. <em>Authentication failed</em> means the username, password or key is wrong; <em>timed out</em> or <em>ECONNREFUSED</em> means the host or port isn't reachable from the machine running TermLoop.</li>
        <li>Use <strong>Edit connection</strong> to fix the details, then <strong>Try again</strong>.</li>
        <li>For key logins, check the key in the <Link to="/docs/keychain">Keychain</Link> and its passphrase.</li>
      </ul>

      <H2>Overview says Disconnected but the terminal works</H2>
      <p>
        Live stats use standard Linux tools (<code>top</code>, <code>free</code>, <code>df</code>…). Servers without them,
        such as macOS or Windows, can connect fine while stats stay empty. Click <strong>Reconnect</strong> to retry after
        a network drop.
      </p>

      <H2>Cloudflare R2 won't connect</H2>
      <ul>
        <li>Choose <strong>Cloudflare R2</strong> as the provider and enter your <strong>Account ID</strong>; no region is needed.</li>
        <li>If your API token is limited to specific buckets, enter one as <strong>Default Bucket</strong>: such tokens can't list buckets.</li>
        <li>See <Link to="/docs/storage#cloudflare-r2">Cloud storage → Cloudflare R2</Link>.</li>
      </ul>

      <H2>A port forward shows an error</H2>
      <p>
        “Nothing accepted the connection” means no service is listening on that remote host and port. Check the{" "}
        <strong>Listening on the server</strong> list, and remember the remote host is resolved on the server.{" "}
        “Already in use” means another program has that local port; leave <strong>Local port</strong> empty to get any
        free one.
      </p>

      <H2>The OS logo is missing</H2>
      <p>
        The OS is detected the first time a server's overview loads. Open the server once, or use{" "}
        <strong>Refresh</strong> in its System panel.
      </p>

      <H2>Can't open TermLoop from another device</H2>
      <p>
        TermLoop only listens on this machine by default. Start it with <code>termloop --host 0.0.0.0</code>, then sign
        in with the access token it prints. See <Link to="/docs/configuration#remote-access">remote access</Link>.
      </p>

      <H2>Port 3721 is already in use</H2>
      <p>
        Another TermLoop may already be running: open <code>http://localhost:3721</code>. Otherwise start on another
        port with <code>termloop --port 8080</code>.
      </p>

      <H2>Still stuck?</H2>
      <p>
        <a href="https://github.com/betaversionio/termloop/issues" target="_blank" rel="noopener noreferrer">Open an issue on GitHub</a>{" "}
        with what you tried and the error you see.
      </p>
    </>
  );
}
