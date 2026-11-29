---
title: Introduction
description: What TermLoop is and how its pieces fit together.
icon: DeveloperDocs
---

TermLoop gives every SSH server a home in your browser: a terminal, a file manager, live stats, port forwarding, cloud storage and a full desktop, all from one command. Your connections and keys stay on your machine.

```bash
npx termloop
```

![Server overview](../images/21-server-overview.png "A server's overview: OS, status, live resources and quick actions.")

## How it works

Running `termloop` starts a small local server (the **daemon**) on `http://localhost:3721`. It holds your SSH connections, terminal sessions and port forwards, and stores your saved servers in `~/.termloop`. Everything else talks to that one daemon:

- **The web app** in your browser (or the desktop app)
- **The CLI**: `termloop ssh`, `termloop storage`, `termloop forward`
- **The VS Code extension**
- **AI clients** such as Claude Code, through the built-in MCP server

So a server you add in the browser shows up in the CLI and VS Code too, and a port forward started from the CLI shows up in the web app.

## What you can do

- [See each server at a glance](./overview.md): OS, uptime, CPU, memory, disk and load
- [Work in the terminal](./terminal.md), with split panes that can each run a different server
- [Manage files](./files.md) over SFTP
- [Forward ports](./port-forwarding.md) to your machine, like `ssh -L`
- [Browse cloud storage](./storage.md): S3, Cloudflare R2, MinIO and Google Cloud Storage
- [Open a desktop](./desktop.md) for any server, with an App Store
- [Let AI clients help](./mcp.md) with your servers

> [!TIP] New here?
> Start with [Installation](./installation.md), then [add your first server](./first-server.md).
