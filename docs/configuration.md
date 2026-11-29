---
title: Configuration
description: Ports, data location and environment.
icon: EssentialsSettings
keywords: port data directory ~/.termloop env
---

## Port

TermLoop listens on **3721** by default.

```bash
termloop --port 8080       # CLI
PORT=8080                  # Docker / environment
```

If you change the port, update MCP clients and the Claude Code plugin to the new URL.

## Where data lives

| Path | Contents |
| --- | --- |
| `~/.termloop/data.db` | Saved servers, Keychain keys, storage accounts and projects (SQLite) |
| `~/.termloop/auth-token` | The access token for [remote access](./configuration.md#remote-access) |
| `~/.termloop/daemon.json` | The running daemon's address, so the CLI, VS Code and the desktop app can find and reuse it |

> [!WARNING]
> `data.db` holds passwords and private keys you've saved. Keep it private, and back it up if you want to move to a new machine.

In Docker, this folder is `/home/termloop/.termloop`; mount a volume there.

## In your browser

Open tabs, split layouts, terminal appearance and the light/dark theme are saved per browser, so they come back after a reload.

## Security

TermLoop runs shells on your servers, so it only accepts what it should:

- **This machine only, by default.** TermLoop listens on `127.0.0.1`, so other devices can't reach it.
- **Other websites are blocked.** Pages you visit can't call TermLoop's API or open a terminal from your browser: only TermLoop's own pages are allowed, and requests that pretend to be for another host name (DNS rebinding) are refused.
- **Local tools need nothing.** The CLI, VS Code, the desktop app and MCP clients on the same machine work without a token.
- Port forwards listen on `127.0.0.1` unless you choose to expose them.

## Remote access

To use TermLoop from another device, start it on all interfaces:

```bash
termloop --host 0.0.0.0
```

Other devices then need the **access token**. TermLoop prints a sign-in link with it at startup; open that link, or go to the address and paste the token on the sign-in page. It's remembered for 30 days.

| Setting | What it does |
| --- | --- |
| `--host <address>` | Address to listen on. Default `127.0.0.1`; `0.0.0.0` for all interfaces |
| `TERMLOOP_HOST` | Same as `--host`, as an environment variable |
| `TERMLOOP_TOKEN` | Use your own access token instead of a generated one |
| `~/.termloop/auth-token` | The generated token, readable only by you; delete it to get a new one |

Scripts and MCP clients on other machines send the token as `Authorization: Bearer <token>`. TermLoop serves plain HTTP, so across untrusted networks put it behind HTTPS (a reverse proxy) or a VPN.
