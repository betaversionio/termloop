import { spawn } from "child_process";
import open from "open";

/**
 * Open a URL in the user's browser.
 *
 * Under `sudo`, the `open` package would launch the browser as root, and root has its
 * own default-browser setting (on macOS that's Safari, since nobody ever changes it).
 * So when we're root via sudo, hand the URL back to the invoking user's session instead.
 */
export async function openBrowser(url: string): Promise<void> {
  const sudoUser = process.env.SUDO_USER;
  const sudoUid = process.env.SUDO_UID;
  const isRoot = process.getuid?.() === 0;

  if (isRoot && sudoUser && sudoUser !== "root") {
    let cmd: string | undefined;
    let args: string[] = [];
    if (process.platform === "darwin" && sudoUid) {
      // `launchctl asuser` puts us in the user's GUI session, so LaunchServices
      // reads their default-browser preference.
      cmd = "launchctl";
      args = ["asuser", sudoUid, "sudo", "-u", sudoUser, "open", url];
    } else if (process.platform === "linux") {
      cmd = "sudo";
      args = [
        "-u", sudoUser,
        "--preserve-env=DISPLAY,WAYLAND_DISPLAY,XDG_RUNTIME_DIR,DBUS_SESSION_BUS_ADDRESS",
        "xdg-open", url,
      ];
    }
    if (cmd && (await runDetached(cmd, args))) return;
  }

  await open(url);
}

function runDetached(cmd: string, args: string[]): Promise<boolean> {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { stdio: "ignore", detached: true });
    child.once("error", () => resolve(false));
    child.once("exit", (code) => resolve(code === 0));
    child.unref();
  });
}
