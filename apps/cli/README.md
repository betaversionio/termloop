# TermLoop

**Your servers, in one browser tab.** Terminal, files, live stats, port forwarding, cloud storage and a full desktop for every SSH server, with one `npx` command.

![Version](https://img.shields.io/npm/v/termloop?label=version)
![License](https://img.shields.io/badge/license-MIT-green)

![TermLoop](https://raw.githubusercontent.com/betaversionio/termloop/main/images/21-server-overview.png)

## Quick Start

```bash
npx termloop
```

Or install globally:

```bash
npm i -g termloop
termloop
```

Opens a browser UI at `http://localhost:3721` where you can manage SSH connections, browse files via SFTP, open terminals, and monitor server stats.

## CLI Options

```
termloop [options]

Options:
  -p, --port <number>  Port to run on (default: 3721)
  --host <address>     Address to listen on (default: 127.0.0.1, this machine only;
                       0.0.0.0 exposes TermLoop, protected by an access token)
  --no-open            Don't open browser automatically
  -V, --version        Output version number
  -h, --help           Display help

Commands:
  menu                 Interactive menu for everything below (alias: home)
  ssh [target]         Pick a saved connection (or open one by name / user@host) in this terminal
  ssh add [user@host]  Add a connection interactively (password, key file, or keychain key)
  ssh ls [--json]      List saved connections
  ssh rm [target]      Remove a connection
  storage              Browse your buckets interactively (S3, R2, MinIO, GCS)
  storage add          Add a storage account
  storage ls [path]    List accounts, buckets (`name:`) or a folder (`name:bucket/dir`, -r)
  storage get <remote> [local]        Download a file (-r for a folder)
  storage put <local...> <remote>     Upload files (-r for folders)
  storage url <remote>                Print a presigned link (1h)
  storage delete <remote>             Delete a file (-r for a folder)
  forward [server] [specs...]         Port-forward (like ssh -L) until Ctrl+C, or -d to keep it running
  forward ls / forward stop           List / stop active forwards
  stats [server]       Live dashboard: CPU, memory, load, disks, network, top processes (alias: top)
  net [server]         Live network view: throughput, interfaces, TCP sockets, listening ports
  ps [server]          List processes (--sort cpu|mem|pid, -n, -f <text>, --json)
  ps kill [server] [pids...]          Stop processes (SIGTERM; --force for SIGKILL)
  exec <server> [command...]          Run a command on one server, several (web,db) or --all (alias: run)
  mcp                  Start the MCP server for AI CLIs
```

Forward specs follow `ssh -L`: `5432`, `8080:80`, `8080:db.internal:5432`, `0.0.0.0:8080:localhost:80` (`0` = any free local port). With no specs, `termloop forward` lists the ports listening on the server so you can pick one.

`stats` and `net` are full-screen and refresh every 2s (`-i` to change). Press `q` to quit. `--once` prints a single snapshot and `--json` prints machine-readable output, so both work in scripts. Use `--` before a command that has its own flags: `termloop exec prod -- df -h`.

Colours follow the TermLoop brand palette, scaled to what your terminal supports (24-bit, 256 or 16 colours). `NO_COLOR=1` turns them off, and piped output is never coloured.

Storage paths are `<storage>:<bucket>/<path>`, or `<storage>:/<path>` for the account's default bucket.

SSH connections and storage accounts are shared with the browser UI. If TermLoop is already running (another terminal, the browser, VS Code), the CLI uses that server instead of starting its own.

## Features

- 🔌 **Live connection screen**: watch each server connect, with the real SSH error and a retry if it can't
- 🧭 **Server overview**: OS detected automatically, live CPU, memory, disk and load gauges
- 🖥️ **Terminal**: 15 themes, resizable split panes that can each run a *different* server, one-click app installs
- 🗂️ **Tabs**: every open server and storage account gets a tab, restored after reload
- 📁 **Files**: browse, upload, download and edit over SFTP
- 🔀 **Port forwarding**: forward any listening port to your machine with live traffic stats
- 🗄️ **Cloud storage**: S3, Cloudflare R2, MinIO and Google Cloud Storage
- 🔐 **Keychain**: save SSH keys once and reuse them across servers
- 🖼️ **Desktop**: a macOS-style desktop per server with an App Store
- 🤖 **MCP server**: let Claude Code and other AI clients manage your servers

![Split terminal across two servers](https://raw.githubusercontent.com/betaversionio/termloop/main/images/23-split-terminal.png)

![Port forwarding](https://raw.githubusercontent.com/betaversionio/termloop/main/images/26-port-forwarding.png)

More screenshots, integrations and development docs: [github.com/betaversionio/termloop](https://github.com/betaversionio/termloop).

## License

MIT
