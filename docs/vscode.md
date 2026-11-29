---
title: VS Code extension
description: Servers, terminals and files inside VS Code.
icon: EssentialsDashboard
keywords: vscode extension aliases
---

**SSH Agent - Termloop** brings your servers into VS Code. It uses the same TermLoop daemon, so everything matches the web app. If TermLoop isn't running, the extension offers to start it.

## Features

- **Connections** in the Explorer sidebar; click one for a real SSH terminal in VS Code
- **TermLoop: Browse Files** opens a server's file system as a workspace folder: open, edit and save files like a local project
- **Add Connection** without leaving VS Code
- **MCP view** with ready-to-run commands for Claude Code and other AI clients
- **TermLoop: Open OS Desktop** opens the server's [desktop](./desktop.md) in a VS Code panel

## Command aliases

Add `.termloop/commands.json` to your workspace to bind short aliases. Typing `/logs` in a TermLoop terminal runs the bound command; anything after it is appended.

```json title=".termloop/commands.json"
{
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
}
```

- `command` can be one string, or per-server commands keyed by server name with a `default`.
- `localScript` uploads a local script, runs it on the server and removes it.
- **TermLoop: Insert Command Alias** lists your aliases to pick from.
