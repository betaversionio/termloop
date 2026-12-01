# TermLoop Desktop

TermLoop as a native app. The window is frameless: the web UI's top bar (with its tabs) is the title bar. The TermLoop server runs inside the app in an Electron utility process, using the same `~/.termloop` data as the CLI, so the app needs no Node, npm or `termloop` install.

## How it fits together

| File | Role |
| --- | --- |
| `src/main.ts` | Windows, menus, navigation and permission rules, downloads, quit flow |
| `src/server.ts` | Starts the server in a utility process (or reuses a `termloop` already running from a terminal, since two servers can't share `data.db`) |
| `src/server-host.ts` | Entry point of that utility process: `createApp()` from the server bundle, static web UI, `daemon.json` registration |
| `src/preload.ts` | Sets `data-desktop` on `<html>` so the web UI's top bar becomes the title bar (see `packages/web/src/index.css`), and reports its height and colours for the native window controls |
| `src/updater.ts` | Auto-update from GitHub Releases (`desktop-vX.Y.Z`) |
| `src/pages.ts`, `src/windowState.ts` | Loading/error pages, remembered window size |
| `scripts/stage-cli.mjs` | Stages `apps/cli/dist` plus its production `node_modules` in `.stage/cli` |
| `scripts/after-pack.cjs` | Copies `.stage/cli` into the app's resources (electron-builder strips `node_modules` from `extraResources`) |

## Develop

```bash
pnpm build:pkg                          # at the repo root: server + web + CLI bundle, which the app loads
pnpm --filter termloop-desktop start
```

Unpackaged, the app loads the server from `../cli/dist`. Rebuild with `pnpm build:pkg` after changing server or web code, then restart.

## Package

```bash
pnpm --filter termloop-desktop dist      # installers for this OS, in release/
pnpm --filter termloop-desktop dist:dir  # just the unpacked app, faster
```

Releases: push a `desktop-vX.Y.Z` tag (use the `publish` skill). `.github/workflows/release-desktop.yml` builds macOS, Windows and Linux installers and attaches them, with the `latest*.yml` files the updater reads, to the release. Desktop releases are the repo's "latest" release, because that's where electron-updater looks; the other release workflows set `make_latest: false`.

Code signing is optional and configured through repo secrets (listed at the top of the workflow). Unsigned macOS builds can't auto-update; the update prompt links to the download instead.

## Icons

The icons in `build/` are generated from the shared brand package: `packages/brand/icons/app-icon.svg`, coloured with `--icon-primary` / `--icon-secondary` from `packages/brand/theme.css`. Don't edit them by hand; change the SVG or those tokens, then from the repo root:

```bash
pnpm icons   # needs uv (brew install uv)
```
