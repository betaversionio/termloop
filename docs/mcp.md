---
title: MCP & AI clients
description: Let Claude Code and other AI clients manage your servers.
icon: DeveloperApi
keywords: claude codex mcp plugin ai agent
---

TermLoop has a built-in **MCP server**, so AI coding clients like Claude Code and Codex can list your servers, run commands, read and write files and check stats, using the connections you've already saved.

## Connect Claude Code

With TermLoop running:

```bash
claude mcp add --transport http termloop http://localhost:3721/mcp
```

[Settings → MCP server](./settings.md) shows this command with your actual address, ready to copy. No auth token is needed.

## Other clients

Point any client that speaks MCP over HTTP at `http://localhost:3721/mcp`. For clients that start MCP servers themselves over stdio, use `termloop mcp` as the command.

## Claude Code plugin

The repo's `claude-plugin/` bundles the MCP server with a skill that teaches Claude to use it well: finding servers by name, when to run commands visibly or in the background, and care with destructive operations.

```bash
claude --plugin-dir ./claude-plugin
```

> [!NOTE]
> The plugin connects to a running TermLoop; it doesn't start one. If you changed the port, update the URL in its `.mcp.json`.

## Tools

| Tool | What it does |
| --- | --- |
| `list_connections` | Your saved servers |
| `run_command` | Run a command on a server |
| `open_terminal` | Open a live terminal session |
| `list_sessions` | Running terminal sessions |
| `read_file` | Read a file over SFTP |
| `write_file` | Write a file over SFTP |
| `get_stats` | CPU, memory, disk and load |

## In VS Code

The [VS Code extension](./vscode.md) has an MCP view with the same connect commands.
