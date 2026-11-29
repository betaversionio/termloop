---
title: Troubleshooting
description: Fixes for common connection and storage problems.
icon: EssentialsHelp
keywords: error problem fix r2 access denied region connection lost
---

## “Connection lost” when opening a server

- The error under **Couldn't reach** is the real SSH error. *Authentication failed* means the username, password or key is wrong; *timed out* or *ECONNREFUSED* means the host or port isn't reachable from the machine running TermLoop.
- Use **Edit connection** to fix the details, then **Try again**.
- For key logins, check the key in the [Keychain](./keychain.md) and its passphrase.

## Overview says Disconnected but the terminal works

Live stats use standard Linux tools (`top`, `free`, `df`…). Servers without them, such as macOS or Windows, can connect fine while stats stay empty. Click **Reconnect** to retry after a network drop.

## Cloudflare R2 won't connect

- Choose **Cloudflare R2** as the provider and enter your **Account ID**; no region is needed.
- If your API token is limited to specific buckets, enter one as **Default Bucket**: such tokens can't list buckets.
- See [Cloud storage → Cloudflare R2](./storage.md#cloudflare-r2).

## A port forward shows an error

“Nothing accepted the connection” means no service is listening on that remote host and port. Check the **Listening on the server** list, and remember the remote host is resolved on the server. “Already in use” means another program has that local port; leave **Local port** empty to get any free one.

## The OS logo is missing

The OS is detected the first time a server's overview loads. Open the server once, or use **Refresh** in its System panel.

## Can't open TermLoop from another device

TermLoop only listens on this machine by default. Start it with `termloop --host 0.0.0.0`, then sign in with the access token it prints. See [remote access](./configuration.md#remote-access).

## Port 3721 is already in use

Another TermLoop may already be running: open `http://localhost:3721`. Otherwise start on another port with `termloop --port 8080`.

## Still stuck?

[Open an issue on GitHub](https://github.com/betaversionio/termloop/issues) with what you tried and the error you see.
