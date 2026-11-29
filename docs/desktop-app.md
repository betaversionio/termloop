---
title: Desktop app
description: TermLoop as a native app with Electron.
icon: DevicesLaptop
keywords: electron native mac windows linux
---

`apps/electron` wraps TermLoop in a native window. It starts (or reuses) the same local daemon as `npx termloop` and bundles it, so the packaged app needs no separate Node.js or npm install.

## Run it from source

```bash
pnpm build:pkg                          # from the repo root: builds the CLI it runs
pnpm --filter termloop-desktop start
```

## Build an installer

```bash
pnpm --filter termloop-desktop dist
```

Produces a `.dmg`, `.exe` or AppImage depending on your OS. Builds aren't code-signed yet, so macOS and Windows will warn about an unknown developer.

## Icons

App icons are generated from `packages/brand/icons/app-icon.svg` in the colours of the shared brand theme. After changing either, run `pnpm icons` at the repo root.
