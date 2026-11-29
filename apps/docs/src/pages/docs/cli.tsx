import { Link } from "react-router";
import { Callout, Code, H2, Table } from "@/components/ui";

export default function Cli() {
  return (
    <>
      <p>
        The <code>termloop</code> command starts the web app and also works your servers, storage and port forwards
        right from your terminal. Install it with <code>npm i -g termloop</code>, or prefix commands with{" "}
        <code>npx</code>.
      </p>
      <Callout type="note">
        The CLI shares everything with the web app. If TermLoop is already running (another terminal, the browser, VS
        Code), the CLI uses it instead of starting its own.
      </Callout>

      <H2 id="start">Start the web app</H2>
      <Code>{`termloop                     # start and open the browser
termloop --port 8080         # another port
termloop --no-open           # don't open the browser
termloop --host 0.0.0.0      # reachable from other devices (token required)`}</Code>

      <H2 id="ssh">ssh</H2>
      <Table
        head={["Command", "What it does"]}
        rows={[
          [<code>termloop ssh [target]</code>, "Pick a saved server (or open one by name or user@host) and get a shell in this terminal"],
          [<code>termloop ssh add [user@host]</code>, "Add a server interactively: password, key file or Keychain key"],
          [<code>termloop ssh ls [--json]</code>, "List saved servers"],
          [<code>termloop ssh rm [target]</code>, "Remove a server"],
        ]}
      />

      <H2 id="storage">storage</H2>
      <p>
        Paths look like <code>&lt;account&gt;:&lt;bucket&gt;/&lt;path&gt;</code>, or <code>&lt;account&gt;:/&lt;path&gt;</code> for the
        account's default bucket.
      </p>
      <Table
        head={["Command", "What it does"]}
        rows={[
          [<code>termloop storage</code>, "Browse buckets interactively (S3, R2, MinIO, GCS)"],
          [<code>termloop storage add</code>, "Add a storage account"],
          [<code>termloop storage ls [path]</code>, <>List accounts, buckets (<code>name:</code>) or a folder (<code>name:bucket/dir</code>, <code>-r</code> for recursive)</>],
          [<code>termloop storage get &lt;remote&gt; [local]</code>, <>Download a file (<code>-r</code> for a folder)</>],
          [<code>termloop storage put &lt;local…&gt; &lt;remote&gt;</code>, <>Upload files (<code>-r</code> for folders)</>],
          [<code>termloop storage url &lt;remote&gt;</code>, "Print a presigned link, valid for 1 hour"],
          [<code>termloop storage delete &lt;remote&gt;</code>, <>Delete a file (<code>-r</code> for a folder)</>],
        ]}
      />
      <Code>{`termloop storage put -r ./dist r2:site/
termloop storage get r2:site/backup.tar.gz .`}</Code>

      <H2 id="forward">forward</H2>
      <p>
        Port-forward like <code>ssh -L</code> until <code>Ctrl+C</code>, or add <code>-d</code> to keep it running in the
        background. With no specs, TermLoop lists the server's listening ports so you can pick one. Also available as{" "}
        <code>termloop tunnel</code>.
      </p>
      <Table
        head={["Spec", "Forwards"]}
        rows={[
          [<code>5432</code>, "localhost:5432 → localhost:5432 on the server"],
          [<code>8080:80</code>, "localhost:8080 → localhost:80"],
          [<code>8080:db.internal:5432</code>, "localhost:8080 → db.internal:5432, as seen from the server"],
          [<code>0.0.0.0:8080:localhost:80</code>, "all interfaces :8080 → localhost:80"],
          [<code>0:3000</code>, "any free local port → localhost:3000"],
        ]}
      />
      <Code>{`termloop forward                       # pick a server and one of its ports
termloop forward prod 5432 6379        # Postgres and Redis from "prod"
termloop forward prod 8080:80 -d       # keep it running
termloop forward ls                    # list active forwards
termloop forward stop                  # pick forwards to stop (ids, ports, names or "all")`}</Code>
      <p>
        <code>--expose</code> listens on all interfaces. Forwards also appear on the{" "}
        <Link to="/docs/port-forwarding">Ports</Link> pages in the web app.
      </p>

      <H2 id="mcp">mcp</H2>
      <Code>termloop mcp</Code>
      <p>Starts the MCP server for AI CLIs. See <Link to="/docs/mcp">MCP & AI clients</Link>.</p>

      <H2 id="help">Help</H2>
      <Code>{`termloop --help
termloop forward --help`}</Code>
    </>
  );
}
