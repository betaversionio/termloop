---
title: Desktop app
description: TermLoop as a native app for macOS, Windows and Linux.
icon: DevicesLaptop
keywords: electron native mac windows linux desktop app download update
---

The desktop app is TermLoop in its own window. It doesn't need Node.js, npm or the `termloop` CLI. The TermLoop server runs inside the app and starts and stops with it.

## Download {#download}

<download-buttons></download-buttons>

The button suggests the installer for the system you're browsing from. On a Mac, pick **Apple silicon** for M1 and later, or **Intel** for older Macs (**Apple menu → About This Mac** shows which). On Linux, the AppImage runs on any distribution; the `.deb` installs on Debian and Ubuntu.

The app checks for updates in the background and asks to restart when one is ready. You can also use **Check for Updates…** (in the **TermLoop** menu on macOS, **Help** elsewhere).

> [!NOTE]
> Builds aren't code-signed yet, so macOS and Windows warn about an unknown developer the first time you open the app. On macOS, right-click the app and choose **Open**. Until builds are signed, macOS can't update in place; the update prompt links to the download instead.

## Your data

The app uses the same `~/.termloop` folder as the CLI, so your servers, keys, storage accounts and settings are the same everywhere.

While the app is open, the CLI (`termloop ssh`, `termloop stats`, …), VS Code and [MCP](./mcp.md) use the app's server. If you started `termloop` in a terminal before opening the app, the app uses that server instead of starting a second one.

Quitting the app stops its server, which closes open terminal sessions and port forwards. The app asks first if any are open.

## Logs

**Help → Show Server Log** opens the server's log:

| System | Location |
| --- | --- |
| macOS | `~/Library/Logs/TermLoop/server.log` |
| Windows | `%APPDATA%\TermLoop\logs\server.log` |
| Linux | `~/.config/TermLoop/logs/server.log` |

## Build it from source

```bash
pnpm build:pkg                                # at the repo root: builds the server and web app
pnpm --filter termloop-desktop start          # run it
pnpm --filter termloop-desktop dist           # build installers into apps/electron/release
```

`dist` builds for the system you run it on. Releases are built by CI for all three when a `desktop-vX.Y.Z` tag is pushed.

## Icons

App icons are generated from `packages/brand/icons/app-icon.svg` in the colours of the shared brand theme. After changing either, run `pnpm icons` at the repo root.
