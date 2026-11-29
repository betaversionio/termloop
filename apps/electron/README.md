# TermLoop Desktop

A native Electron wrapper around TermLoop — spawns (or reuses) the same local daemon as `npx termloop`, then opens it in a plain app window instead of a browser tab. No UI code is duplicated; this just embeds the existing web app.

## Develop

```bash
pnpm --filter termloop build:pkg   # from the repo root — builds apps/cli/dist, which this app spawns
pnpm --filter termloop-desktop start
```

`start` compiles this app and launches Electron. In dev, it spawns `../cli/dist/index.js` directly out of the monorepo — rebuild the CLI (`pnpm run build:pkg` at the repo root) after changing server/web code, then restart.

## Package

```bash
pnpm --filter termloop-desktop dist
```

Runs `electron-builder`, which bundles `apps/cli/dist` in as an extra resource (so the packaged app needs no separate Node/npm/termloop install) and produces a platform installer (`.dmg`/`.exe`/AppImage depending on what you run it on). Code-signing/notarization for macOS and Windows isn't configured — an unsigned build will trigger the OS's "unknown developer" warning until that's set up.

## Icons

The icons in `build/` are generated from the shared brand package: `packages/brand/icons/app-icon.svg` (BetaIcons' `developer/terminal`), coloured with `--icon-primary` / `--icon-secondary` from `packages/brand/theme.css`. Don't edit them by hand; change the SVG or those tokens, then from the repo root:

```bash
pnpm icons   # needs uv (brew install uv)
```

That regenerates `build/icon.png`, `icon.icns` (macOS), `icon.ico` (Windows) and `icons/<n>x<n>.png` (Linux), plus the VS Code extension icon and the web favicons.
