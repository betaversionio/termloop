import { Link } from "react-router";
import { H2 } from "@/components/ui";

export default function Monitor() {
  return (
    <>
      <p>
        <strong>Monitor</strong> is the detailed view of a server's resources. For the at-a-glance version, see the{" "}
        <Link to="/docs/overview">overview</Link>.
      </p>

      <H2>Resources</H2>
      <ul>
        <li><strong>CPU</strong>: usage, model, cores and load averages</li>
        <li><strong>Memory</strong>: total, used and free</li>
        <li><strong>Disks</strong>: every mounted filesystem with its usage</li>
      </ul>
      <p>Numbers refresh automatically while the page is open.</p>

      <H2>Processes</H2>
      <p>
        See what's running, with each process's user, CPU and memory. Quit a runaway process right from the list; if
        the server refuses (for example, it belongs to another user), you'll see why.
      </p>
    </>
  );
}
