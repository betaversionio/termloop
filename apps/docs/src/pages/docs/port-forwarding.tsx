import { Link } from "react-router";
import { Callout, Code, H2, Screenshot, Table } from "@/components/ui";
import { shots } from "@/lib/images";

export default function PortForwarding() {
  return (
    <>
      <p>
        Reach a service on a server from your own machine, like <code>ssh -L</code>: a database, an admin panel, a dev
        server. TermLoop runs the forward for you and shows live traffic.
      </p>
      <Screenshot src={shots.portForwarding} alt="Port forwarding page" />

      <H2>Forward a listening port</H2>
      <p>
        Open a server's <strong>Ports</strong> page. <strong>Listening on the server</strong> lists every open TCP port
        with its process. Click <strong>Forward</strong> next to one.
      </p>
      <p>
        TermLoop uses the same port locally if it's free (5432 → 5432), otherwise any free port. Open{" "}
        <code>localhost:&lt;port&gt;</code> on your machine and you're talking to the server.
      </p>

      <H2>Forward by hand</H2>
      <Table
        head={["Field", "Meaning"]}
        rows={[
          [<strong>Remote host</strong>, <>Resolved <em>on the server</em>. Keep <code>localhost</code> for services on the server itself, or use a host it can reach, like a private database.</>],
          [<strong>Remote port</strong>, "The port to reach"],
          [<strong>Local port</strong>, "Optional. Same as remote if free, otherwise any free port"],
          [<strong>Expose to my network</strong>, <>Listens on <code>0.0.0.0</code> so other devices on your network can use it</>],
        ]}
      />
      <Callout type="warning">Only expose a forward on networks you trust: anyone who can reach your machine can use it.</Callout>

      <H2>Active forwards</H2>
      <p>Each forward shows <code>localhost:5432 → localhost:5432</code> with:</p>
      <ul>
        <li>Open and total connections, and bytes in and out, updated every 2 seconds</li>
        <li>The last error, e.g. when nothing is listening on the remote port</li>
        <li><strong>Copy</strong>, <strong>Open in browser</strong> and <strong>Stop</strong></li>
      </ul>
      <p>
        <strong>Port forwards</strong> in the home sidebar lists every forward across all servers, including ones started
        from the CLI.
      </p>

      <H2>From the CLI</H2>
      <Code>{`termloop forward prod 5432          # Postgres until Ctrl+C
termloop forward prod 8080:80 -d    # keep it running in the background
termloop forward ls                 # list forwards
termloop forward stop               # pick forwards to stop`}</Code>
      <p>See the full spec syntax in the <Link to="/docs/cli#forward">CLI reference</Link>.</p>
    </>
  );
}
