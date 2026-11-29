---
title: Keychain
description: Save SSH keys once and reuse them across servers.
icon: EssentialsKey
keywords: ssh key private key passphrase
---

Save an SSH key once and use it for as many servers as you like. Update the key in one place and every server using it picks up the change.

## Adding keys

- **Keychain → Add Key**: give it a name, then either paste the private key or point to a key file on the machine running TermLoop. Add the passphrase if the key has one.
- **While adding a server**: paste a key and leave *Save to Keychain* ticked; it's saved as “*server* key”.
- **Importing ~/.ssh/config**: each `IdentityFile` is saved automatically.

## Using keys

When a server's login is **SSH key**, choose a saved key from the **Key** picker. Server cards show which key a server uses.

## Where a key is used

Each key's card lists the servers that log in with it, or says it isn't used yet.

> [!NOTE] Deleting keys
> A key that servers still use can't be deleted: TermLoop lists those servers so you can switch them to another key or a password first. Deleting never touches key files on disk.

See also: [adding a server](./first-server.md).
