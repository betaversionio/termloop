import { Link } from "react-router";
import { Callout, H2, Screenshot } from "@/components/ui";
import { shots } from "@/lib/images";

export default function Overview() {
  return (
    <>
      <p>Every server opens on its overview: who it is, whether it's healthy, and shortcuts to everything else.</p>
      <Screenshot src={shots.overview} alt="Server overview on Ubuntu" />

      <H2>At the top</H2>
      <ul>
        <li>The server's <strong>OS logo</strong>, name and <code>user@host:port</code></li>
        <li>A live <strong>status</strong>: Connected, Connecting or Disconnected</li>
        <li>Chips for the OS version, hostname, uptime and your tags</li>
        <li>Buttons for <strong>Terminal</strong>, <strong>Files</strong>, <strong>Monitor</strong> and <strong>Desktop</strong></li>
      </ul>

      <H2>Live gauges</H2>
      <p>Four ring gauges refresh every 10 seconds:</p>
      <ul>
        <li><strong>CPU</strong>: usage, cores and model</li>
        <li><strong>Memory</strong>: used, free and total</li>
        <li><strong>Disk</strong>: the root filesystem's used, free and total</li>
        <li><strong>Load</strong>: the 1, 5 and 15 minute averages; the ring shows load per core</li>
      </ul>
      <p>Gauges are amber while healthy, orange from 70% and red from 90%.</p>

      <H2>System and storage</H2>
      <p>
        <strong>System</strong> lists the OS, kernel, architecture, platform and hostname. Use <strong>Refresh</strong>{" "}
        after an OS upgrade. <strong>Storage</strong> shows every mounted disk with a usage bar.
      </p>

      <H2>OS detection</H2>
      <p>
        TermLoop reads the server's OS the first time you open it and shows the right logo on its card, tab and
        overview: Ubuntu, Debian, Red Hat, Rocky, Alma, Fedora, Arch, Alpine, Oracle Linux, openSUSE, FreeBSD, macOS,
        Windows and more.
      </p>
      <Screenshot src={shots.overviewLinux} alt="Server overview on Oracle Linux" />

      <H2>When a server disconnects</H2>
      <p>
        If stats stop coming back, the status turns red and a <strong>Reconnect</strong> button appears, along with the
        actual error. Reconnecting reuses a working SSH session where possible, so open terminals aren't cut off.
      </p>
      <Callout type="note">
        Live stats use standard Linux tools. On macOS or Windows servers the connection may work while stats stay empty.
        See <Link to="/docs/troubleshooting">Troubleshooting</Link>.
      </Callout>
    </>
  );
}
