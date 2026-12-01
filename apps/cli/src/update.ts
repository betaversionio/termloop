import { spawn, execFileSync } from "child_process";
import fs from "fs";
import path from "path";
import * as p from "@clack/prompts";
import type { Command } from "commander";
import { readDaemonFile, checkHealth } from "@termloop/client";
import { c, sym } from "./theme.js";
import { orExit, run, spinner } from "./ui.js";

export const PKG = "termloop";
export const REGISTRY = (process.env.npm_config_registry || "https://registry.npmjs.org").replace(/\/+$/, "");

type Install =
  | { kind: "global"; manager: "npm" | "pnpm" | "yarn" | "bun" }
  | { kind: "npx" }
  | { kind: "electron" }
  | { kind: "source" }
  | { kind: "local"; root: string };

interface UpdateOpts {
  check?: boolean;
  tag: string;
  yes?: boolean;
}

/** Works out how this copy of termloop was installed, from where its files live. */
function detectInstall(pkgRoot: string): Install {
  if (process.versions.electron || process.env.ELECTRON_RUN_AS_NODE) return { kind: "electron" };

  let root = pkgRoot;
  try {
    root = fs.realpathSync(pkgRoot);
  } catch {
    // keep the unresolved path
  }
  const p = root.split(path.sep).join("/");

  if (p.includes("/_npx/") || p.includes("/dlx/")) return { kind: "npx" };
  if (!p.includes("/node_modules/")) return { kind: "source" };
  if (p.includes("/.bun/install/global/")) return { kind: "global", manager: "bun" };
  if (p.includes("/yarn/global/") || p.includes("/Yarn/Data/global/")) return { kind: "global", manager: "yarn" };
  if (/\/pnpm\/global\//i.test(p) || p.includes("/pnpm-global/")) return { kind: "global", manager: "pnpm" };

  // Anything else under node_modules is npm's global root, or a project's own node_modules.
  try {
    const globalRoot = execFileSync("npm", ["root", "-g"], {
      encoding: "utf-8",
      stdio: ["ignore", "pipe", "ignore"],
      shell: process.platform === "win32",
    }).trim();
    const g = fs.realpathSync(globalRoot).split(path.sep).join("/");
    if (p.startsWith(g + "/")) return { kind: "global", manager: "npm" };
  } catch {
    // npm missing or failed — assume global, the documented way to install
    return { kind: "global", manager: "npm" };
  }
  return { kind: "local", root };
}

function installCommand(manager: "npm" | "pnpm" | "yarn" | "bun", spec: string): [string, string[]] {
  switch (manager) {
    case "pnpm":
      return ["pnpm", ["add", "-g", spec]];
    case "yarn":
      return ["yarn", ["global", "add", spec]];
    case "bun":
      return ["bun", ["add", "-g", spec]];
    default:
      return ["npm", ["install", "-g", spec]];
  }
}

async function fetchVersion(tag: string): Promise<string> {
  const res = await fetch(`${REGISTRY}/${PKG}/${encodeURIComponent(tag)}`, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(10_000),
  }).catch((err: Error) => {
    throw new Error(`Couldn't reach the npm registry (${err.message}).`);
  });
  if (res.status === 404) throw new Error(`No "${tag}" release of ${PKG} on the registry.`);
  if (!res.ok) throw new Error(`The npm registry answered ${res.status} ${res.statusText}.`);
  const { version } = (await res.json()) as { version?: string };
  if (!version) throw new Error("The npm registry returned no version.");
  return version;
}

/** Compares semver strings: negative if a < b. A release outranks its own prereleases. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) => {
    const [core, pre = ""] = v.replace(/^v/, "").split("-", 2);
    return { nums: core.split(".").map((n) => parseInt(n, 10) || 0), pre };
  };
  const x = parse(a);
  const y = parse(b);
  for (let i = 0; i < 3; i++) {
    const d = (x.nums[i] ?? 0) - (y.nums[i] ?? 0);
    if (d) return d;
  }
  if (x.pre === y.pre) return 0;
  if (!x.pre) return 1;
  if (!y.pre) return -1;
  return x.pre.localeCompare(y.pre, undefined, { numeric: true });
}

function runInstall(cmd: string, args: string[]): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "inherit", shell: process.platform === "win32" });
    child.on("error", (err: NodeJS.ErrnoException) =>
      reject(new Error(err.code === "ENOENT" ? `\`${cmd}\` isn't on your PATH.` : err.message))
    );
    child.on("exit", (code) => resolve(code ?? 1));
  });
}

async function selfUpdate(current: string, pkgRoot: string, opts: UpdateOpts): Promise<void> {
  const s = spinner();
  s.start("Checking for updates");
  const latest = await fetchVersion(opts.tag);
  const cmp = compareVersions(current, latest);
  // An explicit tag (e.g. "beta", "0.9.1") means "install that", even if it's older.
  const explicit = opts.tag !== "latest";
  if (cmp === 0 || (cmp > 0 && !explicit)) {
    s.stop(`${c.success(sym.ok)} You're on the latest version ${c.accent(`v${current}`)}`);
    return;
  }
  s.stop(`${cmp < 0 ? "Update available" : "Different version"}: ${c.dim(`v${current}`)} ${sym.arrow} ${c.accent(`v${latest}`)}`);

  if (opts.check) {
    console.log(`\n  Run ${c.accent("termloop self-update")} to install it.\n`);
    process.exitCode = cmp < 0 ? 10 : 0; // scripts can tell "outdated" apart from errors
    return;
  }

  const install = detectInstall(pkgRoot);
  switch (install.kind) {
    case "electron":
      console.log(`\n  This copy ships inside the TermLoop desktop app, which updates itself.\n`);
      return;
    case "npx":
      console.log(`\n  You're running TermLoop through npx. Get the new version with ${c.accent(`npx ${PKG}@latest`)}.\n`);
      return;
    case "source":
      console.log(`\n  This is a source checkout. Update it with ${c.accent("git pull && pnpm build:pkg")}.\n`);
      return;
    case "local":
      console.log(
        `\n  TermLoop is a dependency of the project in ${c.dim(install.root.replace(/[\\/]node_modules[\\/].*$/, ""))}.` +
          `\n  Update it there, e.g. ${c.accent(`npm install ${PKG}@${latest}`)}.\n`
      );
      return;
  }

  const [cmd, args] = installCommand(install.manager, `${PKG}@${latest}`);
  const shown = `${cmd} ${args.join(" ")}`;
  if (!opts.yes && process.stdin.isTTY) {
    const ok = orExit(await p.confirm({ message: `Run ${c.accent(shown)}?`, initialValue: true }));
    if (!ok) return;
  }

  console.log(`\n  ${c.dim("$")} ${shown}\n`);
  const code = await runInstall(cmd, args);
  if (code !== 0) {
    const hint =
      process.platform !== "win32" && install.manager === "npm"
        ? `\n  If that was a permissions error (EACCES), rerun with ${c.accent("sudo termloop self-update")}` +
          `\n  or point npm at a user-owned prefix: https://docs.npmjs.com/resolving-eacces-permissions-errors-when-installing-packages-globally`
        : "";
    throw new Error(`${shown} exited with code ${code}.${hint}`);
  }

  console.log(`\n  ${c.success(sym.ok)} Updated TermLoop to ${c.accent(`v${latest}`)}`);

  // A daemon started before the update keeps running the old code until it restarts.
  const daemon = readDaemonFile();
  if (daemon && daemon.pid !== process.pid && (await checkHealth(daemon.port))) {
    console.log(
      `  ${c.warn(sym.warn)} TermLoop is still running the old version (pid ${daemon.pid}, port ${daemon.port}).` +
        `\n    Stop it and run ${c.accent("termloop")} again to use v${latest}.`
    );
  }
  console.log("");
}

export function registerUpdateCommand(program: Command, version: string, pkgRoot: string): void {
  program
    .command("self-update")
    .alias("upgrade")
    .description("Update termloop to the latest version")
    .option("--check", "Only check; exit code 10 if an update is available")
    .option("--tag <tag>", "npm dist-tag or version to install", "latest")
    .option("-y, --yes", "Don't ask before installing")
    .action(run((opts: UpdateOpts) => selfUpdate(version, pkgRoot, opts)));
}
