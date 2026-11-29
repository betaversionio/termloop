import { Link } from "react-router";
import { Callout, Code, H2, Table } from "@/components/ui";

export default function Installation() {
  return (
    <>
      <p>TermLoop needs <strong>Node.js 18 or newer</strong>. It runs on macOS, Linux and Windows.</p>

      <H2>Run with npx</H2>
      <p>The quickest way: no install, always the latest version.</p>
      <Code>npx termloop</Code>
      <p>
        TermLoop starts on <code>http://localhost:3721</code> and opens it in your browser. Keep the terminal open
        while you use it; press <code>Ctrl+C</code> to stop.
      </p>

      <H2>Install globally</H2>
      <Code>{`npm i -g termloop
termloop`}</Code>
      <p>This also gives you the <Link to="/docs/cli">CLI commands</Link> (<code>termloop ssh</code>, <code>termloop storage</code>, …) everywhere.</p>

      <H2>Options</H2>
      <Table
        head={["Option", "What it does"]}
        rows={[
          [<code>-p, --port &lt;number&gt;</code>, "Port to run on (default 3721)"],
          [<code>--host &lt;address&gt;</code>, <>Address to listen on (default <code>127.0.0.1</code>, this machine only). See <Link to="/docs/configuration#remote-access">remote access</Link></>],
          [<code>--no-open</code>, "Don't open the browser automatically"],
          [<code>-V, --version</code>, "Print the version"],
          [<code>-h, --help</code>, "Show help, including every CLI command"],
        ]}
      />
      <Code>termloop --port 8080 --no-open</Code>

      <H2>Docker</H2>
      <p>Self-host TermLoop on a machine of your choice:</p>
      <Code>{`docker build -t termloop docker
docker run -d --name termloop -p 3721:3721 -v termloop-data:/home/termloop/.termloop termloop`}</Code>
      <p>
        The named volume keeps your connections, SSH keys and settings across restarts and upgrades. To run on another
        port, set <code>PORT</code> and change both sides of <code>-p</code>:
      </p>
      <Code>docker run -d --name termloop -e PORT=8080 -p 8080:8080 -v termloop-data:/home/termloop/.termloop termloop</Code>
      <Callout type="warning">Without the volume, everything is lost when the container is removed.</Callout>
      <p>
        In Docker, TermLoop listens on all interfaces so the published port works, and requests from outside the
        container need the <strong>access token</strong>. Find the sign-in link in <code>docker logs termloop</code>, or
        choose your own token with <code>-e TERMLOOP_TOKEN=…</code>. See{" "}
        <Link to="/docs/configuration#remote-access">remote access</Link>.
      </p>

      <H2>Desktop app</H2>
      <p>
        Prefer a native window? See the <Link to="/docs/desktop-app">desktop app</Link>, which bundles everything so
        no separate Node install is needed.
      </p>

      <H2>Already running?</H2>
      <p>
        If TermLoop is already running (in another terminal, the browser, VS Code or the desktop app), new{" "}
        <code>termloop</code> commands reuse it instead of starting a second one.
      </p>
    </>
  );
}
