import { Link } from "react-router";
import { Callout, Code, H2, Screenshot } from "@/components/ui";
import { shots } from "@/lib/images";

export default function Introduction() {
  return (
    <>
      <p>
        TermLoop gives every SSH server a home in your browser: a terminal, a file manager, live stats, port
        forwarding, cloud storage and a full desktop, all from one command. Your connections and keys stay on your
        machine.
      </p>
      <Code>npx termloop</Code>
      <Screenshot src={shots.overview} alt="Server overview" caption="A server's overview: OS, status, live resources and quick actions." />

      <H2>How it works</H2>
      <p>
        Running <code>termloop</code> starts a small local server (the <strong>daemon</strong>) on{" "}
        <code>http://localhost:3721</code>. It holds your SSH connections, terminal sessions and port forwards, and
        stores your saved servers in <code>~/.termloop</code>. Everything else talks to that one daemon:
      </p>
      <ul>
        <li><strong>The web app</strong> in your browser (or the desktop app)</li>
        <li><strong>The CLI</strong>: <code>termloop ssh</code>, <code>termloop storage</code>, <code>termloop forward</code></li>
        <li><strong>The VS Code extension</strong></li>
        <li><strong>AI clients</strong> such as Claude Code, through the built-in MCP server</li>
      </ul>
      <p>
        So a server you add in the browser shows up in the CLI and VS Code too, and a port forward started from the
        CLI shows up in the web app.
      </p>

      <H2>What you can do</H2>
      <ul>
        <li><Link to="/docs/overview">See each server at a glance</Link>: OS, uptime, CPU, memory, disk and load</li>
        <li><Link to="/docs/terminal">Work in the terminal</Link>, with split panes that can each run a different server</li>
        <li><Link to="/docs/files">Manage files</Link> over SFTP</li>
        <li><Link to="/docs/port-forwarding">Forward ports</Link> to your machine, like <code>ssh -L</code></li>
        <li><Link to="/docs/storage">Browse cloud storage</Link>: S3, Cloudflare R2, MinIO and Google Cloud Storage</li>
        <li><Link to="/docs/desktop">Open a desktop</Link> for any server, with an App Store</li>
        <li><Link to="/docs/mcp">Let AI clients help</Link> with your servers</li>
      </ul>

      <Callout type="tip" title="New here?">
        Start with <Link to="/docs/installation">Installation</Link>, then <Link to="/docs/first-server">add your first server</Link>.
      </Callout>
    </>
  );
}
