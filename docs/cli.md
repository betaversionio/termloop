---
title: CLI reference
description: ssh, storage, forward and mcp from your terminal.
icon: DeveloperCode
keywords: command line termloop ssh storage forward mcp options update upgrade
---

The `termloop` command starts the web app and also works your servers, storage and port forwards right from your terminal. Install it with `npm i -g termloop`, or prefix commands with `npx`.

> [!NOTE]
> The CLI shares everything with the web app. If TermLoop is already running (another terminal, the browser, VS Code), the CLI uses it instead of starting its own.

## Start the web app {#start}

```bash
termloop                     # start and open the browser
termloop --port 8080         # another port
termloop --no-open           # don't open the browser
termloop --host 0.0.0.0      # reachable from other devices (token required)
```

## ssh

| Command | What it does |
| --- | --- |
| `termloop ssh [target]` | Pick a saved server (or open one by name or user@host) and get a shell in this terminal |
| `termloop ssh add [user@host]` | Add a server interactively: password, key file or Keychain key |
| `termloop ssh ls [--json]` | List saved servers |
| `termloop ssh rm [target]` | Remove a server |

## storage

Paths look like `<account>:<bucket>/<path>`, or `<account>:/<path>` for the account's default bucket.

| Command | What it does |
| --- | --- |
| `termloop storage` | Browse buckets interactively (S3, R2, MinIO, GCS) |
| `termloop storage add` | Add a storage account |
| `termloop storage ls [path]` | List accounts, buckets (`name:`) or a folder (`name:bucket/dir`, `-r` for recursive) |
| `termloop storage get <remote> [local]` | Download a file (`-r` for a folder) |
| `termloop storage put <local…> <remote>` | Upload files (`-r` for folders) |
| `termloop storage url <remote>` | Print a presigned link, valid for 1 hour |
| `termloop storage delete <remote>` | Delete a file (`-r` for a folder) |

```bash
termloop storage put -r ./dist r2:site/
termloop storage get r2:site/backup.tar.gz .
```

## forward

Port-forward like `ssh -L` until `Ctrl+C`, or add `-d` to keep it running in the background. With no specs, TermLoop lists the server's listening ports so you can pick one. Also available as `termloop tunnel`.

| Spec | Forwards |
| --- | --- |
| `5432` | localhost:5432 → localhost:5432 on the server |
| `8080:80` | localhost:8080 → localhost:80 |
| `8080:db.internal:5432` | localhost:8080 → db.internal:5432, as seen from the server |
| `0.0.0.0:8080:localhost:80` | all interfaces :8080 → localhost:80 |
| `0:3000` | any free local port → localhost:3000 |

```bash
termloop forward                       # pick a server and one of its ports
termloop forward prod 5432 6379        # Postgres and Redis from "prod"
termloop forward prod 8080:80 -d       # keep it running
termloop forward ls                    # list active forwards
termloop forward stop                  # pick forwards to stop (ids, ports, names or "all")
```

`--expose` listens on all interfaces. Forwards also appear on the [Ports](./port-forwarding.md) pages in the web app.

## mcp

```bash
termloop mcp
```

Starts the MCP server for AI CLIs. See [MCP & AI clients](./mcp.md).

## self-update

```bash
termloop self-update             # update to the latest release (also: termloop upgrade)
termloop self-update --check     # only check; exits with code 10 if an update is available
termloop self-update --tag beta  # install a dist-tag or a specific version
```

It updates a global install with the package manager that installed it (npm, pnpm, yarn or bun). With `npx`, run `npx termloop@latest` instead. The desktop app updates itself. If TermLoop is already running, restart it to use the new version.

TermLoop checks for a new release at most once a day, in the background, and mentions it after a command finishes. It stays quiet with `--json`, when output isn't a terminal, and in CI. Set `TERMLOOP_NO_UPDATE_CHECK=1` to turn it off.

## Help

```bash
termloop --help
termloop forward --help
```
