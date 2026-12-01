/** Opens the unpacked app that `pnpm dist:dir` just built in apps/electron/release. */
import { spawn } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const release = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../release");
const dir = existsSync(release) && readdirSync(release).find((d) => /-unpacked$|^mac/.test(d));
if (!dir) {
  console.error("No packaged app in apps/electron/release. Run `pnpm --filter termloop-desktop dist:dir` first.");
  process.exit(1);
}
const appDir = path.join(release, dir);
const [cmd, args] =
  process.platform === "darwin"
    ? ["open", [path.join(appDir, "TermLoop.app")]]
    : process.platform === "win32"
      ? [path.join(appDir, "TermLoop.exe"), []]
      : [path.join(appDir, ["termloop", "termloop-desktop", "TermLoop"].find((n) => existsSync(path.join(appDir, n))) ?? "termloop"), []];
console.log(`Opening ${path.relative(process.cwd(), appDir)}`);
spawn(cmd, args, { detached: true, stdio: "ignore" }).unref();
