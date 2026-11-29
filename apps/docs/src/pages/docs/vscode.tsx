import { Link } from "react-router";
import { Code, H2 } from "@/components/ui";

export default function VsCode() {
  return (
    <>
      <p>
        <strong>SSH Agent - Termloop</strong> brings your servers into VS Code. It uses the same TermLoop daemon, so
        everything matches the web app. If TermLoop isn't running, the extension offers to start it.
      </p>

      <H2>Features</H2>
      <ul>
        <li><strong>Connections</strong> in the Explorer sidebar; click one for a real SSH terminal in VS Code</li>
        <li><strong>TermLoop: Browse Files</strong> opens a server's file system as a workspace folder: open, edit and save files like a local project</li>
        <li><strong>Add Connection</strong> without leaving VS Code</li>
        <li><strong>MCP view</strong> with ready-to-run commands for Claude Code and other AI clients</li>
        <li><strong>TermLoop: Open OS Desktop</strong> opens the server's <Link to="/docs/desktop">desktop</Link> in a VS Code panel</li>
      </ul>

      <H2>Command aliases</H2>
      <p>
        Add <code>.termloop/commands.json</code> to your workspace to bind short aliases. Typing <code>/logs</code> in a
        TermLoop terminal runs the bound command; anything after it is appended.
      </p>
      <Code lang="json" title=".termloop/commands.json">{`{
  "logs": {
    "description": "Tail the app logs",
    "command": "docker logs -f my-app --tail 200"
  },
  "restart": {
    "command": {
      "default": "sudo systemctl restart my-app",
      "staging": "sudo systemctl restart my-app-staging"
    }
  },
  "deploy": {
    "localScript": "./scripts/deploy.sh"
  }
}`}</Code>
      <ul>
        <li><code>command</code> can be one string, or per-server commands keyed by server name with a <code>default</code>.</li>
        <li><code>localScript</code> uploads a local script, runs it on the server and removes it.</li>
        <li><strong>TermLoop: Insert Command Alias</strong> lists your aliases to pick from.</li>
      </ul>
    </>
  );
}
