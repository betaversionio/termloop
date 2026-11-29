import fs from "fs";
import os from "os";
import path from "path";
import { randomBytes, timingSafeEqual } from "crypto";
import type { IncomingMessage } from "http";
import type { NextFunction, Request, Response } from "express";

/**
 * Who may talk to the daemon.
 *
 * TermLoop runs shells on your servers, so the daemon must never be reachable by things
 * you didn't intend:
 *
 * 1. **Other websites in your browser.** A page on evil.com could otherwise call
 *    http://localhost:3721/api/... or open ws://localhost:3721/ws/terminal from your
 *    browser. Browser requests carry an Origin header; only TermLoop's own pages (same
 *    host) and localhost dev servers are accepted. CORS is not enabled.
 * 2. **DNS rebinding.** A domain that resolves to 127.0.0.1 would be "same origin" with
 *    itself; while bound to loopback only, the Host header must be localhost.
 * 3. **Other machines.** The daemon listens on 127.0.0.1 unless started with --host. When
 *    exposed, requests from anything but loopback need the access token (cookie from the
 *    login page, `Authorization: Bearer`, or `?token=` once, which sets the cookie).
 *
 * Local tools (CLI, VS Code, desktop app, MCP over stdio/HTTP on this machine) send no
 * Origin and come from loopback, so they keep working without a token.
 */

const DATA_DIR = path.join(os.homedir(), ".termloop");
const TOKEN_FILE = path.join(DATA_DIR, "auth-token");
const COOKIE = "termloop_token";

export interface AccessConfig {
  /** Address the daemon listens on. */
  host: string;
  /** Required from non-loopback clients when exposed. */
  token: string;
}

let config: AccessConfig = { host: "127.0.0.1", token: "" };

export const LOOPBACK_HOSTS = new Set(["127.0.0.1", "localhost", "::1"]);

export function isLoopbackHost(host: string): boolean {
  return LOOPBACK_HOSTS.has(host.replace(/^\[|\]$/g, ""));
}

/** True when the daemon only listens on this machine. */
export function isLocalOnly(): boolean {
  return isLoopbackHost(config.host);
}

/**
 * The token for exposed mode: TERMLOOP_TOKEN if set, otherwise one generated on first use
 * and kept in ~/.termloop/auth-token (owner-only), so it stays the same across restarts.
 */
export function loadOrCreateToken(): string {
  const fromEnv = process.env.TERMLOOP_TOKEN?.trim();
  if (fromEnv) return fromEnv;
  try {
    const existing = fs.readFileSync(TOKEN_FILE, "utf-8").trim();
    if (existing) return existing;
  } catch {
    // no token yet
  }
  const token = randomBytes(24).toString("base64url");
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(TOKEN_FILE, token + "\n", { mode: 0o600 });
  return token;
}

/** Called once at startup with the address the server will listen on. */
export function configureAccess(host: string): AccessConfig {
  config = { host, token: isLoopbackHost(host) ? "" : loadOrCreateToken() };
  return config;
}

function remoteIsLoopback(req: IncomingMessage): boolean {
  const ip = (req.socket.remoteAddress ?? "").replace(/^::ffff:/, "");
  return ip === "127.0.0.1" || ip === "::1";
}

function hostnameOf(hostHeader: string | undefined): string {
  if (!hostHeader) return "";
  // "[::1]:3721" → "::1", "localhost:3721" → "localhost"
  const m = hostHeader.match(/^\[([^\]]+)\]/) ?? hostHeader.match(/^([^:]+)/);
  return (m?.[1] ?? "").toLowerCase();
}

/** Browsers send Origin on cross-origin requests and WebSocket upgrades. */
function originAllowed(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin || origin === "null") return !origin; // no Origin: a non-browser client
  let url: URL;
  try {
    url = new URL(origin);
  } catch {
    return false;
  }
  // TermLoop's own pages (served by this daemon, whatever address it's reached at)…
  if (url.host === req.headers.host) return true;
  // …or a localhost dev server (Vite on :5173, the docs site) talking to a local daemon.
  return isLoopbackHost(url.hostname) && remoteIsLoopback(req);
}

/** DNS rebinding guard: while loopback-only, the Host header must name this machine. */
function hostAllowed(req: IncomingMessage): boolean {
  if (!isLocalOnly()) return true;
  return isLoopbackHost(hostnameOf(req.headers.host));
}

function readCookie(req: IncomingMessage, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return undefined;
}

function tokenMatches(candidate: string | undefined): boolean {
  if (!candidate || !config.token) return false;
  const a = Buffer.from(candidate);
  const b = Buffer.from(config.token);
  return a.length === b.length && timingSafeEqual(a, b);
}

function presentedToken(req: IncomingMessage): string | undefined {
  const auth = req.headers.authorization;
  if (auth?.startsWith("Bearer ")) return auth.slice(7).trim();
  return readCookie(req, COOKIE);
}

/** Token check, needed only from other machines while exposed. */
function authenticated(req: IncomingMessage): boolean {
  if (isLocalOnly() || remoteIsLoopback(req)) return true;
  return tokenMatches(presentedToken(req));
}

/** For WebSocket upgrades (terminal sessions): same rules as HTTP. */
export function verifyUpgrade(req: IncomingMessage): boolean {
  return hostAllowed(req) && originAllowed(req) && authenticated(req);
}

const LOGIN_PAGE = (error: boolean) => `<!doctype html>
<html lang="en" class="dark"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign in · TermLoop</title>
<style>
  *{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;background:#090909;color:#fafafa;
  font-family:Poppins,system-ui,sans-serif;background-image:radial-gradient(rgba(255,255,255,.07) 1px,transparent 1px);background-size:22px 22px}
  .card{width:min(92vw,380px);padding:28px;border:1px solid #1f1f1f;border-radius:16px;background:#111;box-shadow:0 20px 60px -20px rgba(245,158,11,.35)}
  .eyebrow{display:flex;align-items:center;gap:8px;color:#f59e0b;font-size:10px;font-weight:600;letter-spacing:.35em;text-transform:uppercase}
  .eyebrow:before{content:"";width:24px;height:1px;background:#f59e0b}
  h1{margin:8px 0 4px;font-size:24px;font-weight:900;letter-spacing:-.02em}p{margin:0 0 18px;color:#a1a1aa;font-size:13px;line-height:1.5}
  input{width:100%;padding:11px 12px;border-radius:10px;border:1px solid #27272a;background:#090909;color:#fafafa;font:13px ui-monospace,monospace}
  input:focus{outline:none;border-color:#f59e0b}
  button{margin-top:12px;width:100%;padding:11px;border:0;border-radius:10px;font-weight:700;color:#0a0a0a;cursor:pointer;
  background:linear-gradient(#fcd34d,#f59e0b);box-shadow:0 8px 24px -10px rgba(245,158,11,.8)}
  .err{margin:0 0 12px;color:#f87171;font-size:12px}code{color:#fafafa}
</style></head><body><form class="card" method="post" action="/login">
<div class="eyebrow">TermLoop</div><h1>Sign in</h1>
<p>This TermLoop is reachable from your network, so it needs its access token. Find it in the terminal where TermLoop started, or in <code>~/.termloop/auth-token</code>.</p>
${error ? '<p class="err">That token isn\'t right.</p>' : ""}
<input name="token" type="password" placeholder="Access token" autofocus autocomplete="current-password">
<button type="submit">Sign in</button></form></body></html>`;

function setTokenCookie(res: Response) {
  res.cookie(COOKIE, config.token, {
    httpOnly: true,
    sameSite: "strict",
    maxAge: 1000 * 60 * 60 * 24 * 30,
    path: "/",
  });
}

/** Express middleware: runs before everything else (API, MCP, static files, the SPA). */
export function accessMiddleware(req: Request, res: Response, next: NextFunction) {
  if (!hostAllowed(req)) {
    res.status(421).type("text").send("TermLoop only answers to localhost. Start it with --host to expose it.");
    return;
  }
  if (!originAllowed(req)) {
    res.status(403).json({ success: false, error: "Cross-origin requests are not allowed" });
    return;
  }

  // Health checks carry no data, and tools use them to find a running daemon.
  if (req.path === "/api/health") return next();

  // Login page and form (only meaningful while exposed).
  if (req.path === "/login") {
    if (isLocalOnly()) return res.redirect("/");
    if (req.method === "POST") {
      let body = "";
      req.setEncoding("utf8");
      req.on("data", (c: string) => (body += c));
      req.on("end", () => {
        const token = new URLSearchParams(body).get("token") ?? "";
        if (tokenMatches(token)) {
          setTokenCookie(res);
          res.redirect(303, "/");
        } else {
          res.status(401).type("html").send(LOGIN_PAGE(true));
        }
      });
      return;
    }
    return res.type("html").send(LOGIN_PAGE(false));
  }

  if (authenticated(req)) return next();

  // `?token=` (the link printed at startup): set the cookie and drop it from the URL.
  const queryToken = typeof req.query.token === "string" ? req.query.token : undefined;
  if (queryToken && tokenMatches(queryToken)) {
    setTokenCookie(res);
    const url = new URL(req.originalUrl, "http://x");
    url.searchParams.delete("token");
    return res.redirect(url.pathname + url.search);
  }

  if (req.path.startsWith("/api") || req.path === "/mcp" || req.path.startsWith("/ws")) {
    res.status(401).json({ success: false, error: "Authentication required" });
    return;
  }
  res.redirect("/login");
}
