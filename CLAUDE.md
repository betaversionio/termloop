# TermLoop

A browser-based, OS-like UI for managing remote servers over SSH (terminal, SFTP file manager, stats, cloud storage, marketplace apps). Shipped to users as the `termloop` npm CLI (`npx termloop`), plus a VS Code extension and an Electron desktop app.

## Monorepo layout

pnpm workspaces + Turborepo. `packageManager` is pinned in the root `package.json`, so use that pnpm version.

| Path | Package | What it is |
| --- | --- | --- |
| `packages/shared` | `@termloop/shared` | Shared TS types (`ServerConnection`, `SSHKey`, `WsMessage`, `ApiResponse`, marketplace types). Build it first. |
| `packages/server` | `@termloop/server` | NestJS daemon: REST under `/api`, WebSockets (`/ws/terminal`), MCP at `/mcp`. Holds the SSH connections (`ssh2`). Data lives in `~/.termloop/data.db` (sql.js + drizzle). |
| `packages/web` | `@termloop/web` | React + Vite + TanStack Router frontend (the "desktop" UI). |
| `packages/client-sdk` | `@termloop/client` | Node client for the daemon's HTTP/WS API (`createClient`), daemon discovery (`findRunningDaemon`), and the MCP tool definitions. Private; it gets bundled into the CLI. |
| `packages/react` | `@termloop/react` | Public SDK for marketplace apps and widgets. |
| `apps/cli` | `termloop` | The published CLI. Hosts the daemon plus the bundled server and web build. |
| `apps/vscode-extension` | `termloop-vscode` | VS Code extension. |
| `apps/electron` | `termloop-desktop` | Desktop app. Frameless window whose title bar is the web UI's top bar; hosts the server itself in a utility process. See its README. |
| `apps/create-termloop-app` | `create-termloop-app` | Scaffolder for marketplace apps and widgets. |
| `marketplace-apps/*` | | First-party marketplace apps (docker-manager, tn5250). |
| `claude-plugin/` | | Claude Code plugin (manage-servers skill). |
| `docs/` | | Documentation pages in Markdown (`_meta.json` sets the sidebar order). |
| `apps/docs` | `@termloop/docs` | Docs site (React Router framework mode, `ssr: false` + prerender) that turns `docs/*.md` into static HTML for GitHub Pages. |

## Commands

```bash
pnpm install
pnpm build                 # turbo build, all packages
pnpm build:pkg             # build + bundle server/web into apps/cli/dist (needed to run the CLI)
node apps/cli/dist/index.js  # run the built CLI (starts the daemon, opens the browser)
pnpm dev                   # turbo dev (web + server watch)
pnpm validate-catalog      # validate marketplace catalogs; run after touching packages/web/public/registry
pnpm --filter termloop typecheck
```

Gotcha: `pnpm --filter termloop build` (tsdown) runs with `clean: true`, so it **wipes `apps/cli/dist/server` and `dist/web`**. Run `pnpm build:pkg` (or `pnpm --filter termloop bundle` after a full build) before you run the CLI again.

There's no test suite. To verify a change, build it and run it.

## Architecture notes

- **Single daemon.** Every frontend (browser UI, `termloop ssh`, `termloop mcp`, the VS Code extension, Electron) talks to one daemon over HTTP/WS. There must never be two: `data.db` is loaded into memory and rewritten whole, so two servers would overwrite each other. The desktop app hosts the daemon while it's open. `~/.termloop/daemon.json` records its pid and port. `findRunningDaemon()` health-checks it, and `apps/cli/src/daemon/ensure.ts` starts the daemon in-process if none is running. If the CLI hosts the daemon itself, it has to `process.exit()` when it's done, because the HTTP server would otherwise keep it alive.
- **Terminal sessions** live in the daemon (`packages/server/src/terminal`). When a client socket detaches, the shell stays open for a 60s grace period so the client can re-attach with `terminal:attach`.
- **Secrets.** `GET /api/connections` strips `password`/`privateKey`/`passphrase`. Never print or log a full `ServerConnection`.
- **CLI layout** (`apps/cli/src`):
  - `index.ts`: commander root (daemon + browser).
  - `mcp/`: the `termloop mcp` stdio server.
  - `ssh/`: `termloop ssh [target] | add | ls | rm`. This is an interactive picker and TTY bridge built on `@clack/prompts` and `@termloop/client`.
  - `storage/`: `termloop storage` (interactive bucket explorer) plus `add | ls | rm | get | put | url | delete`. Remote paths are `<storage>:<bucket>/<path>`, and `<storage>:/<path>` means the default bucket.
  - `forward/`: `termloop forward [server] [specs...] | ls | stop`. Local port forwards are hosted by the daemon's `TunnelService`, so the forward lives in the daemon process, not the CLI. Foreground mode stops its own forwards on SIGINT/SIGTERM/SIGHUP. `-d` leaves them running and is refused when the CLI is hosting the daemon itself (`daemonIsInProcess()`).
  - `monitor/`: `termloop stats|top`, `net`, `ps [kill]`, `exec|run`. These use the daemon's `/stats/:id`, `/stats/:id/processes`, `/stats/:id/network` and `/ssh/:id/exec`. The live views use `screen.ts` (alternate screen, `liveScreen()` + `poll()`), and every view also has `--once` / `--json`.
  - `menu.ts`: `termloop menu|home`, the interactive hub that calls into the other commands' exported functions.
  - `theme.ts`: brand palette (amber `#F59E0B`, matching `packages/brand/theme.css`) with truecolor/256/16/none detection, plus ANSI-aware layout helpers (`bar`, `sparkline`, `table`, `truncate`, `header`). Use the semantic colours (`c.accent`, `c.success`, `c.error`, `c.warn`, `c.dim`, `c.brand`), not raw ANSI codes. Clack's own prompt colours can't be themed.
  - `ui.ts`: shared helpers. `run()` wraps every command action (it always exits and turns errors into clean output), and `spinner()` must be used instead of `p.spinner()` so errors end it properly.
  - `program.parse(process.argv, { from: "node" })` is deliberate (because of Electron); don't change it.
- When you add a daemon endpoint that the CLI or MCP needs, add it to `packages/client-sdk/src/client.ts` **and** to `packages/server/src/mcp/local-client.ts`, the server's in-process implementation of the same `TermLoopClient` interface. The server build fails if the two don't match.
- Daemon discovery (`findRunningDaemon(port)`) checks the lockfile first and then probes `/api/health` on the port, so the CLI reuses servers that never wrote a lockfile, such as `pnpm dev:server`.

## Conventions

- TypeScript strict, ESM everywhere (`.js` extensions in relative imports).
- Commits use gitmoji with the real emoji character, lowercase, no period, e.g. `✨ add ssh command to cli`. See `.claude/skills/commit`.
- Releases are tag-driven (`cli-vX.Y.Z`, `react-vX.Y.Z`, `create-app-vX.Y.Z`, vscode tags) and CI does the publishing. Use the `publish` skill. Don't run `npm publish` locally.
