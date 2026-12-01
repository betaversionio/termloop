/**
 * Runs in every TermLoop window before the page. It tags <html> with
 * data-desktop="<platform>" so the web UI turns its top bar into the window's title
 * bar (see packages/web/src/index.css), and reports that bar's height and colours so
 * the native window controls sit inside it and match the theme.
 */
import { contextBridge, ipcRenderer } from "electron";

contextBridge.exposeInMainWorld("termloopDesktop", { platform: process.platform });

const root = () => document.documentElement as HTMLElement | null;

function tag(): void {
  root()?.setAttribute("data-desktop", process.platform);
}
tag();

ipcRenderer.on("fullscreen", (_e, on: boolean) => {
  const el = root();
  if (!el) return;
  if (on) el.setAttribute("data-fullscreen", "");
  else el.removeAttribute("data-fullscreen");
  report();
});

const transparent = (c: string) => !c || c === "transparent" || /rgba\(.*,\s*0\)$/.test(c);

let last = "";
function report(): void {
  const bars = Array.from(document.querySelectorAll<HTMLElement>(".app-titlebar"));
  // The topmost visible one: the OS view's menu bar covers the normal top bar.
  const bar = bars.reverse().find((b) => b.getBoundingClientRect().height > 0 && b.getBoundingClientRect().top <= 1);
  const height = bar ? Math.round(bar.getBoundingClientRect().height) : 0;
  const style = bar ? getComputedStyle(bar) : null;
  let bg = style?.backgroundColor ?? "";
  if (transparent(bg)) bg = getComputedStyle(document.body).backgroundColor;
  const fg = style?.color ?? getComputedStyle(document.body).color;
  const msg = JSON.stringify({ height, bg, fg });
  if (msg === last) return;
  last = msg;
  ipcRenderer.send("titlebar", { height, bg, fg });
}

window.addEventListener("DOMContentLoaded", () => {
  tag();
  report();
  // Theme switches change <html>'s class; entering the OS view changes <body>'s.
  const observer = new MutationObserver(() => requestAnimationFrame(report));
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "style"] });
  observer.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  // Route changes swap the bar without touching either; a cheap periodic check covers them.
  setInterval(report, 1000);
});
