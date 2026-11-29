---
title: Server overview
description: Live status, OS detection and resource gauges for each server.
icon: DeveloperServer
keywords: dashboard cpu memory disk load os reconnect
---

Every server opens on its overview: who it is, whether it's healthy, and shortcuts to everything else.

![Server overview on Ubuntu](../images/21-server-overview.png)

## At the top

- The server's **OS logo**, name and `user@host:port`
- A live **status**: Connected, Connecting or Disconnected
- Chips for the OS version, hostname, uptime and your tags
- Buttons for **Terminal**, **Files**, **Monitor** and **Desktop**

## Live gauges

Four ring gauges refresh every 10 seconds:

- **CPU**: usage, cores and model
- **Memory**: used, free and total
- **Disk**: the root filesystem's used, free and total
- **Load**: the 1, 5 and 15 minute averages; the ring shows load per core

Gauges are amber while healthy, orange from 70% and red from 90%.

## System and storage

**System** lists the OS, kernel, architecture, platform and hostname. Use **Refresh** after an OS upgrade. **Storage** shows every mounted disk with a usage bar.

## OS detection

TermLoop reads the server's OS the first time you open it and shows the right logo on its card, tab and overview: Ubuntu, Debian, Red Hat, Rocky, Alma, Fedora, Arch, Alpine, Oracle Linux, openSUSE, FreeBSD, macOS, Windows and more.

![Server overview on Oracle Linux](../images/22-server-overview-linux.png)

## When a server disconnects

If stats stop coming back, the status turns red and a **Reconnect** button appears, along with the actual error. Reconnecting reuses a working SSH session where possible, so open terminals aren't cut off.

> [!NOTE]
> Live stats use standard Linux tools. On macOS or Windows servers the connection may work while stats stay empty. See [Troubleshooting](./troubleshooting.md).
