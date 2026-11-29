---
title: Add your first server
description: Connect a server with a password or SSH key, or import ~/.ssh/config.
icon: StatesAllDone
keywords: connection add import ssh config password key
---

Servers are saved once and then available everywhere: the web app, the CLI, VS Code and AI clients.

## Add a server

1. **Open Servers**

   Click **TermLoop** in the top bar, then **Add Server**.

1. **Enter the connection**

   Give it a **name**, then the **host**, **port** (usually 22) and **username**.

1. **Choose how to log in**

   - **Password**: type it in.
   - **SSH key**: pick a key saved in the [Keychain](./keychain.md), or paste a private key. Leave *Save to Keychain* ticked to reuse it on other servers.

1. **Test and save**

   Click **Test Connection** to check the details, then save. Add tags and a colour to organise your list.

## Import from ~/.ssh/config

Already have hosts in your SSH config? Choose **Add Server → Import SSH Config** and pick the hosts to add. Each `IdentityFile` is saved to the Keychain automatically as “*host* (imported)” and linked to that server.

> [!NOTE]
> Imported key paths are read on the machine running TermLoop, so they work when TermLoop runs on the same computer as your SSH config.

## Open it

Click the server's card. TermLoop shows the connection as it happens, then lands on the server's [overview](./overview.md). The server also gets its own [tab](./tabs.md) in the top bar.

![Connection screen](../images/20-connection-screen.png "The connection screen while a server connects.")

If the server can't be reached, you'll see the actual SSH error with **Try again** and **Edit connection**. See [Troubleshooting](./troubleshooting.md) for common causes.

## From the terminal

You can add and open servers from the CLI too:

- `termloop ssh add user@host` adds one interactively
- `termloop ssh` picks a saved server and opens a shell right in your terminal
