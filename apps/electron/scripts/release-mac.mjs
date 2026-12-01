/**
 * Builds the macOS installers (Apple silicon + Intel .dmg/.zip and latest-mac.yml) on this
 * Mac and uploads them to the GitHub release for apps/electron's current version
 * (tag desktop-vX.Y.Z). CI builds Windows and Linux; macOS runners are slow and costly.
 *
 * Usage, from the repo root, after the desktop-vX.Y.Z tag is pushed:
 *   pnpm release:mac
 * Uploads with GH_TOKEN if set, otherwise the token of the active `gh` account, which
 * must have write access to the repo. Builds are unsigned unless CSC_LINK is set.
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

if (process.platform !== "darwin") {
  console.error("macOS installers have to be built on a Mac.");
  process.exit(1);
}

const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { version } = JSON.parse(readFileSync(path.join(app, "package.json"), "utf-8"));

const env = { ...process.env };
if (!env.GH_TOKEN) {
  try {
    env.GH_TOKEN = execFileSync("gh", ["auth", "token"], { encoding: "utf-8" }).trim();
  } catch {
    console.error("Set GH_TOKEN, or log in with `gh auth login`, to upload to GitHub.");
    process.exit(1);
  }
}
if (!env.CSC_LINK) env.CSC_IDENTITY_AUTO_DISCOVERY = "false"; // unsigned unless a cert is provided

const run = (cmd, args) => execFileSync(cmd, args, { cwd: app, env, stdio: "inherit" });
console.log(`Building TermLoop ${version} for macOS and uploading to desktop-v${version} ...`);
run("pnpm", ["build"]);
run("pnpm", ["stage-cli"]);
run("npx", ["electron-builder", "--mac", "--publish", "always"]);
console.log(`Done: https://github.com/betaversionio/termloop/releases/tag/desktop-v${version}`);
