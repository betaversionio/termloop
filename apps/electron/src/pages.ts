/** Built-in pages shown before the web UI is reachable. Links to `termloop-app://<action>`
 * are intercepted by the window's will-navigate handler (see main.ts). */

export const ACTION_SCHEME = "termloop-app:";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function page(body: string): string {
  const html = `<!doctype html><html><head><meta charset="utf-8"><title>TermLoop</title>
<style>
  :root { color-scheme: dark; }
  html, body { height: 100%; margin: 0; }
  body { background: #0a0a0a; color: #e5e5e5; font: 14px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif;
         display: flex; align-items: center; justify-content: center; -webkit-user-select: none; user-select: none;
         -webkit-app-region: drag; /* frameless window: the whole page moves it */ }
  a, pre { -webkit-app-region: no-drag; }
  main { text-align: center; max-width: 560px; padding: 24px; }
  .logo { color: #F59E0B; font-size: 28px; font-weight: 600; letter-spacing: .02em; }
  .muted { color: #8a8a8a; }
  h2 { font-weight: 600; margin: 16px 0 8px; }
  .spinner { width: 22px; height: 22px; margin: 20px auto 0; border: 2px solid #333; border-top-color: #F59E0B; border-radius: 50%; animation: spin .8s linear infinite; }
  @keyframes spin { to { transform: rotate(360deg); } }
  pre { text-align: left; background: #141414; border: 1px solid #262626; border-radius: 8px; padding: 12px; max-height: 220px; overflow: auto;
        font: 12px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace; color: #bdbdbd; white-space: pre-wrap; word-break: break-word; -webkit-user-select: text; user-select: text; }
  .actions { display: flex; gap: 8px; justify-content: center; margin-top: 18px; }
  a.btn { text-decoration: none; padding: 7px 14px; border-radius: 6px; border: 1px solid #333; color: #e5e5e5; }
  a.btn.primary { background: #F59E0B; border-color: #F59E0B; color: #0a0a0a; font-weight: 600; }
  a.btn:hover { filter: brightness(1.1); }
</style></head><body><main>${body}</main></body></html>`;
  return `data:text/html;charset=utf-8,${encodeURIComponent(html)}`;
}

export function loadingPage(): string {
  return page(`<div class="logo">◆ TermLoop</div><div class="spinner"></div><p class="muted">Starting…</p>`);
}

export function errorPage(title: string, details?: string): string {
  return page(
    `<div class="logo">◆ TermLoop</div>
     <h2>${esc(title)}</h2>
     ${details ? `<pre>${esc(details)}</pre>` : ""}
     <div class="actions">
       <a class="btn primary" href="${ACTION_SCHEME}//retry">Try again</a>
       <a class="btn" href="${ACTION_SCHEME}//logs">Show log</a>
     </div>`
  );
}

export function disconnectedPage(): string {
  return page(
    `<div class="logo">◆ TermLoop</div>
     <h2>Lost connection to the TermLoop server</h2>
     <p class="muted">It may have been stopped from a terminal. Reconnecting starts it again if needed.</p>
     <div class="actions">
       <a class="btn primary" href="${ACTION_SCHEME}//retry">Reconnect</a>
       <a class="btn" href="${ACTION_SCHEME}//logs">Show log</a>
     </div>`
  );
}
