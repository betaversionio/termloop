---
title: Installation
description: Run TermLoop with npx, npm, Docker or the desktop app.
icon: DeveloperDeploy
keywords: install npx npm docker port
---

TermLoop needs **Node.js 18 or newer**. It runs on macOS, Linux and Windows.

## Run with npx

The quickest way: no install, always the latest version.

```bash
npx termloop
```

TermLoop starts on `http://localhost:3721` and opens it in your browser. Keep the terminal open while you use it; press `Ctrl+C` to stop.

## Install globally

```bash
npm i -g termloop
termloop
```

This also gives you the [CLI commands](./cli.md) (`termloop ssh`, `termloop storage`, …) everywhere. Update later with `termloop self-update`.

## Options

| Option | What it does |
| --- | --- |
| `-p, --port <number>` | Port to run on (default 3721) |
| `--host <address>` | Address to listen on (default `127.0.0.1`, this machine only). See [remote access](./configuration.md#remote-access) |
| `--no-open` | Don't open the browser automatically |
| `-V, --version` | Print the version |
| `-h, --help` | Show help, including every CLI command |

```bash
termloop --port 8080 --no-open
```

## Docker

Self-host TermLoop on a machine of your choice:

```bash
docker build -t termloop docker
docker run -d --name termloop -p 3721:3721 -v termloop-data:/home/termloop/.termloop termloop
```

The named volume keeps your connections, SSH keys and settings across restarts and upgrades. To run on another port, set `PORT` and change both sides of `-p`:

```bash
docker run -d --name termloop -e PORT=8080 -p 8080:8080 -v termloop-data:/home/termloop/.termloop termloop
```

> [!WARNING]
> Without the volume, everything is lost when the container is removed.

In Docker, TermLoop listens on all interfaces so the published port works, and requests from outside the container need the **access token**. Find the sign-in link in `docker logs termloop`, or choose your own token with `-e TERMLOOP_TOKEN=…`. See [remote access](./configuration.md#remote-access).

## Desktop app

Prefer a native app? [Download TermLoop for macOS, Windows or Linux](./desktop-app.md#download). It includes everything, so you don't need Node.js, and it updates itself.

## Already running?

If TermLoop is already running (in another terminal, the browser, VS Code or the desktop app), new `termloop` commands reuse it instead of starting a second one.
