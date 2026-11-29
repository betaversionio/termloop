import { Link } from "react-router";
import { Callout, H2, Kbd, Screenshot } from "@/components/ui";
import { shots } from "@/lib/images";

export default function Terminal() {
  return (
    <>
      <p>
        A real SSH terminal powered by xterm.js, with full colour, keyboard and mouse support. Sessions keep running
        when you switch tabs or pages, and reconnect on their own after a network blip.
      </p>

      <H2>Split panes</H2>
      <p>Run several shells side by side, even on different servers, to compare them or work on two at once.</p>
      <Screenshot src={shots.splitTerminal} alt="Split terminal with two servers" caption="Oracle and another Linux server in one split." />
      <ul>
        <li>Use the <strong>split right</strong> and <strong>split down</strong> buttons in the terminal toolbar, then choose <em>this server</em> or any other saved server.</li>
        <li>Or right-click the server's tab and use <strong>Split terminal right / down</strong>.</li>
        <li>Drag the divider to resize. Use <strong>Stack</strong> / <strong>Side by side</strong> in the toolbar to switch the layout.</li>
        <li>Each pane is its own shell. Close one with its <Kbd>✕</Kbd>.</li>
        <li>When panes mix servers, each shows a small label with the server's name and address.</li>
      </ul>
      <p>
        Panes belong to the tab you opened them in: closing that tab closes them. Your split layout is saved and comes
        back after a reload.
      </p>

      <H2>Themes and fonts</H2>
      <p>
        Pick from 15 themes (Dracula, Monokai, Nord, Tokyo Night and more), 6 monospace fonts and sizes from 12 to
        20px. Open the appearance panel from the terminal toolbar, or use the <strong>Terminal</strong> section of{" "}
        <Link to="/docs/settings">Settings</Link>. Changes apply to every open terminal immediately.
      </p>

      <H2>One-click app installs</H2>
      <p>
        The <strong>Apps</strong> button opens a catalogue of popular self-hosted apps: databases, CMSs, storage,
        security and DevOps tools. Fill in the few options an app needs and TermLoop runs its install script in the
        active pane.
      </p>
      <Callout type="tip">With split panes, installs go to the pane you clicked last (marked with a thin amber line).</Callout>
    </>
  );
}
