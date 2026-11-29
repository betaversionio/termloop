---
title: Port forwarding
description: Reach ports on your servers from your machine, like ssh -L.
icon: DevicesRouter
keywords: tunnel forward ssh -L ports
---

Reach a service on a server from your own machine, like `ssh -L`: a database, an admin panel, a dev server. TermLoop runs the forward for you and shows live traffic.

![Port forwarding page](../images/26-port-forwarding.png)

## Forward a listening port

Open a server's **Ports** page. **Listening on the server** lists every open TCP port with its process. Click **Forward** next to one.

TermLoop uses the same port locally if it's free (5432 → 5432), otherwise any free port. Open `localhost:<port>` on your machine and you're talking to the server.

## Forward by hand

| Field | Meaning |
| --- | --- |
| **Remote host** | Resolved *on the server*. Keep `localhost` for services on the server itself, or use a host it can reach, like a private database. |
| **Remote port** | The port to reach |
| **Local port** | Optional. Same as remote if free, otherwise any free port |
| **Expose to my network** | Listens on `0.0.0.0` so other devices on your network can use it |

> [!WARNING]
> Only expose a forward on networks you trust: anyone who can reach your machine can use it.

## Active forwards

Each forward shows `localhost:5432 → localhost:5432` with:

- Open and total connections, and bytes in and out, updated every 2 seconds
- The last error, e.g. when nothing is listening on the remote port
- **Copy**, **Open in browser** and **Stop**

**Port forwards** in the home sidebar lists every forward across all servers, including ones started from the CLI.

## From the CLI

```bash
termloop forward prod 5432          # Postgres until Ctrl+C
termloop forward prod 8080:80 -d    # keep it running in the background
termloop forward ls                 # list forwards
termloop forward stop               # pick forwards to stop
```

See the full spec syntax in the [CLI reference](./cli.md#forward).
