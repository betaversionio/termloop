/**
 * electron-builder afterPack hook: copies the staged TermLoop server (.stage/cli, made by
 * stage-cli.mjs) into the app's resources as `cli/`. Done here rather than through
 * extraResources because electron-builder always drops node_modules from those.
 * Runs before code signing, so the copied files are signed with the app.
 *
 * The copy sets each file's mode when it creates it and never calls chmod: macOS's App
 * Management protection refuses chmod inside the bundle of an app that has been launched
 * before (EPERM), which is what fs.cpSync does after copying each directory.
 */
const fs = require("node:fs");
const path = require("node:path");

const SKIP_FILE = /(\.map|\.d\.ts|\.d\.mts|\.d\.cts|\.tsbuildinfo)$|^(CHANGELOG|HISTORY)(\.\w+)?$/i;
// .bin holds npm's command shims (symlinks); nothing runs them inside the app.
const SKIP_DIR = /^(test|tests|__tests__|docs|example|examples|\.github|\.bin)$/i;

function copyTree(src, dest) {
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const from = path.join(src, entry.name);
    const to = path.join(dest, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIR.test(entry.name)) copyTree(from, to);
    } else if (entry.isSymbolicLink()) {
      fs.symlinkSync(fs.readlinkSync(from), to);
    } else if (entry.isFile() && !SKIP_FILE.test(entry.name)) {
      fs.writeFileSync(to, fs.readFileSync(from), { mode: fs.statSync(from).mode & 0o777 });
    }
  }
}

exports.default = async function afterPack(context) {
  const src = path.resolve(__dirname, "../.stage/cli");
  if (!fs.existsSync(path.join(src, "node_modules"))) {
    throw new Error("Missing .stage/cli/node_modules. Run `pnpm stage-cli` first.");
  }
  const resources =
    context.electronPlatformName === "darwin"
      ? path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`, "Contents", "Resources")
      : path.join(context.appOutDir, "resources");
  const dest = path.join(resources, "cli");
  fs.rmSync(dest, { recursive: true, force: true });
  copyTree(src, dest);
};
