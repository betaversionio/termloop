/**
 * Stages a self-contained copy of the termloop CLI for electron-builder to ship as an
 * extra resource: apps/cli/dist plus its production dependencies, installed with npm
 * exactly as `npm i -g termloop` would. Without node_modules the bundled daemon
 * can't load NestJS, ssh2, etc.
 *
 * Install scripts are skipped on purpose: the only native addons (ssh2's crypto binding,
 * cpu-features) are optional, and builds made for this machine's Node would not load in
 * Electron's runtime anyway. ssh2 falls back to its pure-JS implementation.
 *
 * Usage: node scripts/stage-cli.mjs   (after `pnpm build:pkg` at the repo root)
 */
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const cliRoot = path.resolve(here, "../../cli");
const stage = path.resolve(here, "../.stage/cli");

for (const p of ["dist/index.js", "dist/server/main.js", "dist/web/index.html"]) {
  if (!existsSync(path.join(cliRoot, p))) {
    console.error(`Missing apps/cli/${p}. Run \`pnpm build:pkg\` at the repo root first.`);
    process.exit(1);
  }
}

const pkg = JSON.parse(readFileSync(path.join(cliRoot, "package.json"), "utf-8"));

rmSync(stage, { recursive: true, force: true });
mkdirSync(stage, { recursive: true });
cpSync(path.join(cliRoot, "dist"), path.join(stage, "dist"), { recursive: true });
// Only what's needed at runtime. devDependencies use the workspace: protocol, which npm can't read.
writeFileSync(
  path.join(stage, "package.json"),
  JSON.stringify(
    { name: pkg.name, version: pkg.version, type: pkg.type, private: true, dependencies: pkg.dependencies },
    null,
    2
  )
);

console.log(`Installing termloop@${pkg.version} production dependencies into .stage/cli ...`);
execFileSync(
  "npm",
  ["install", "--omit=dev", "--ignore-scripts", "--no-audit", "--no-fund", "--no-package-lock", "--loglevel=error"],
  { cwd: stage, stdio: "inherit", shell: process.platform === "win32" }
);
console.log("Staged CLI ready.");
