import { Link } from "react-router";
import { H2, Screenshot } from "@/components/ui";
import { shots } from "@/lib/images";

export default function Desktop() {
  return (
    <>
      <p>
        Every server has a macOS-style desktop that opens in its own browser tab: a dock, windows you can move and
        resize, wallpapers and widgets, all working on that server.
      </p>
      <Screenshot src={shots.desktop} alt="Desktop with Finder" />

      <H2>Built-in apps</H2>
      <ul>
        <li><strong>Finder</strong>: browse and manage the server's files</li>
        <li><strong>Terminal</strong>: a shell on the server</li>
        <li><strong>Activity Monitor</strong>: live resources and processes</li>
        <li><strong>TextEdit</strong>: edit text files</li>
        <li><strong>Browser</strong>: open web apps running on the server, through an automatic port forward</li>
        <li><strong>Calculator</strong> and <strong>Settings</strong></li>
      </ul>

      <H2>App Store and widgets</H2>
      <p>
        The <strong>App Store</strong> adds more apps to the desktop, such as a Docker manager or an IBM i 5250
        terminal. Widgets like a clock and server stats can sit on the desktop.
      </p>
      <p>Want to build your own? See <Link to="/docs/marketplace-apps">Build marketplace apps</Link>.</p>

      <H2>Opening it</H2>
      <p>
        Click <strong>Desktop</strong> on a server's overview, or <strong>OS</strong> in its sidebar. In VS Code, run{" "}
        <code>TermLoop: Open OS Desktop</code>.
      </p>
    </>
  );
}
