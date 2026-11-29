# TermLoop

**Your servers, in one browser tab.** Terminal, files, live stats, port forwarding, cloud storage and a full desktop for every SSH server, with one `npx` command.

![Version](https://img.shields.io/npm/v/termloop?label=version)
![License](https://img.shields.io/badge/license-MIT-green)

**[Documentation →](https://betaversionio.github.io/termloop/)**

![TermLoop](https://raw.githubusercontent.com/betaversionio/termloop/main/images/21-server-overview.png)

## Quick Start

```bash
npx termloop
```

Opens TermLoop at `http://localhost:3721`. Or install it globally with `npm i -g termloop` and run `termloop`.

TermLoop only listens on your machine by default. To reach it from another device, run `termloop --host 0.0.0.0` and sign in with the access token it prints ([remote access](https://betaversionio.github.io/termloop/docs/configuration#remote-access)).

<details>
<summary><b>Run with Docker</b></summary>

```bash
docker build -t termloop docker
docker run -d --name termloop -p 3721:3721 -v termloop-data:/home/termloop/.termloop termloop
```

The volume keeps your connections, keys and settings across restarts. To use another port, set `PORT` and change both sides of `-p`, e.g. `-e PORT=8080 -p 8080:8080`. Requests from outside the container need the access token: find the sign-in link in `docker logs termloop`, or set your own with `-e TERMLOOP_TOKEN=...`.

</details>

## Features

- 🔌 **Live connection screen**: watch each server connect, with the real SSH error and a retry if it can't
- 🧭 **Server overview**: OS detected automatically, live CPU, memory, disk and load gauges, every mounted disk
- 🖥️ **Terminal**: xterm.js with 15 themes, split panes (side by side or stacked, resizable) that can each run a *different* server, and one-click app installs
- 🗂️ **Tabs**: every open server and storage account gets a tab, restored after reload; right-click to split, rename, duplicate or close
- 📁 **Files**: browse, upload, download, edit and manage files over SFTP
- 🔀 **Port forwarding**: forward any listening port to your machine (like `ssh -L`) with live traffic stats
- 🗄️ **Cloud storage**: browse S3, Cloudflare R2, MinIO and Google Cloud Storage buckets like folders
- 🔐 **Keychain**: save SSH keys once, reuse them across servers, see which servers use each key
- 🖼️ **Desktop**: a macOS-style desktop per server with Finder, Terminal, Browser, Activity Monitor and an App Store
- 🤖 **AI-ready**: a built-in MCP server lets Claude Code and other AI clients manage your servers

<table>
  <tr>
    <td width="50%"><img src="https://raw.githubusercontent.com/betaversionio/termloop/main/images/20-connection-screen.png" alt="Connection screen"><br><sub><b>Connection screen</b></sub></td>
    <td width="50%"><img src="https://raw.githubusercontent.com/betaversionio/termloop/main/images/23-split-terminal.png" alt="Split terminal across two servers"><br><sub><b>Split terminal across two servers</b></sub></td>
  </tr>
  <tr>
    <td><img src="https://raw.githubusercontent.com/betaversionio/termloop/main/images/26-port-forwarding.png" alt="Port forwarding"><br><sub><b>Port forwarding</b></sub></td>
    <td><img src="https://raw.githubusercontent.com/betaversionio/termloop/main/images/22-server-overview-linux.png" alt="Overview on Oracle Linux"><br><sub><b>OS detection: Oracle Linux</b></sub></td>
  </tr>
  <tr>
    <td><img src="https://raw.githubusercontent.com/betaversionio/termloop/main/images/24-storage-explorer.png" alt="Cloudflare R2 bucket"><br><sub><b>Browsing a Cloudflare R2 bucket</b></sub></td>
    <td><img src="https://raw.githubusercontent.com/betaversionio/termloop/main/images/25-storage-credentials.png" alt="Storage accounts"><br><sub><b>Storage accounts</b></sub></td>
  </tr>
  <tr>
    <td colspan="2"><img src="https://raw.githubusercontent.com/betaversionio/termloop/main/images/27-os-desktop-finder.png" alt="Desktop with Finder"><br><sub><b>Server desktop with Finder</b></sub></td>
  </tr>
</table>

## CLI

The same connections and storage accounts work from your terminal:

```bash
termloop ssh                    # pick a saved server and open a shell here
termloop ssh add user@host      # add a server
termloop storage                # browse buckets interactively
termloop storage put -r ./dist r2:site/   # upload a folder (get, ls, url, delete too)
termloop forward prod 5432      # forward Postgres from "prod" until Ctrl+C (-d to keep it running)
termloop mcp                    # MCP server for AI CLIs
```

Run `termloop --help` for every command and option, or see the [CLI README](apps/cli/README.md).

## Integrations

- **Claude Code plugin**: [`claude-plugin/`](claude-plugin) bundles the MCP server with a skill that teaches Claude to use it well. Run `claude --plugin-dir ./claude-plugin` while TermLoop is running.
- **VS Code extension**: servers, terminals and files inside VS Code ([`apps/vscode-extension`](apps/vscode-extension)).
- **Desktop app**: a native Electron wrapper ([`apps/electron`](apps/electron)).
- **Marketplace apps**: build your own desktop apps and widgets with [`@termloop/react`](packages/react); see [CONTRIBUTING.md](CONTRIBUTING.md).

## Development

Requires Node.js 18+ and pnpm.

```bash
git clone https://github.com/betaversionio/termloop.git
cd termloop
pnpm install
pnpm dev          # server on :3721 + web on :5173 with hot reload
pnpm build:pkg    # build everything and bundle the CLI package
pnpm dev:docs     # docs site on :5180
```

| Path | What |
| --- | --- |
| `packages/server` | NestJS backend: SSH, SFTP, terminal WebSocket, stats, tunnels, storage |
| `packages/web` | React frontend (Vite, Tailwind CSS v4, Radix UI) |
| `packages/shared` | Shared TypeScript types |
| `packages/brand` | Shared branding: theme tokens, fonts, effects and the app icon (used by the web app and docs) |
| `packages/client-sdk` | `@termloop/client`, the daemon's typed API client |
| `apps/cli` | The `termloop` CLI and npm package |
| `docs` | The documentation, as Markdown pages |
| `apps/docs` | The docs site: prerenders `docs/` to static HTML for GitHub Pages |

Built with React 19, TypeScript, xterm.js, NestJS, ssh2, SQLite (Drizzle) and Turborepo.

## License

MIT
