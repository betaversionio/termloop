import fs from "fs";
import path from "path";
import { Readable } from "stream";
import { pipeline } from "stream/promises";
import type { ReadableStream as WebReadableStream } from "stream/web";
import type { TermLoopClient } from "@termloop/client";
import type { Remote } from "./remote.js";

export interface RemoteObject {
  key: string;
  size: number;
}

/** Every object under `prefix`, walking sub-folders and pages. */
export async function listRecursive(client: TermLoopClient, r: Omit<Remote, "path">, prefix: string): Promise<RemoteObject[]> {
  const out: RemoteObject[] = [];
  const queue = [prefix];
  while (queue.length) {
    const dir = queue.shift()!;
    let token: string | undefined;
    do {
      const page = await client.storage.objects(r.cred.id, r.bucket, dir, token);
      for (const o of page.objects) if (!o.key.endsWith("/")) out.push({ key: o.key, size: o.size });
      queue.push(...page.folders);
      token = page.isTruncated ? page.nextContinuationToken : undefined;
    } while (token);
  }
  return out;
}

/** True if `key` names an existing folder (a common prefix with something in it). */
export async function isRemoteFolder(client: TermLoopClient, r: Remote): Promise<boolean> {
  if (!r.path) return true;
  const prefix = r.path.endsWith("/") ? r.path : `${r.path}/`;
  const page = await client.storage.objects(r.cred.id, r.bucket, prefix);
  return page.objects.length > 0 || page.folders.length > 0;
}

export async function downloadObject(
  client: TermLoopClient,
  r: Omit<Remote, "path">,
  key: string,
  dest: string
): Promise<number> {
  const url = await client.storage.signedUrl(r.cred.id, r.bucket, key);
  const res = await fetch(url);
  if (res.status === 404) throw new Error(`${key} doesn't exist in ${r.bucket}`);
  if (!res.ok || !res.body) throw new Error(`Download of ${key} failed: HTTP ${res.status}`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  // Write to a temp file and rename, so a failed download never leaves a truncated file behind.
  const tmp = `${dest}.termloop-part`;
  try {
    await pipeline(Readable.fromWeb(res.body as WebReadableStream), fs.createWriteStream(tmp));
    fs.renameSync(tmp, dest);
  } catch (err) {
    fs.rmSync(tmp, { force: true });
    throw err;
  }
  return fs.statSync(dest).size;
}

export async function uploadFile(client: TermLoopClient, r: Omit<Remote, "path">, file: string, key: string): Promise<number> {
  const body = fs.readFileSync(file);
  await client.storage.upload(r.cred.id, r.bucket, key, body, contentTypeFor(file));
  return body.length;
}

/** Every regular file under `dir`, as paths relative to it (using "/" separators). */
export function walkLocal(dir: string): string[] {
  const out: string[] = [];
  const visit = (rel: string) => {
    for (const entry of fs.readdirSync(path.join(dir, rel), { withFileTypes: true })) {
      const childRel = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) visit(childRel);
      else if (entry.isFile()) out.push(childRel);
    }
  };
  visit("");
  return out;
}

const TYPES: Record<string, string> = {
  html: "text/html", htm: "text/html", css: "text/css", js: "text/javascript", mjs: "text/javascript",
  json: "application/json", txt: "text/plain", md: "text/markdown", csv: "text/csv", xml: "application/xml",
  yaml: "application/yaml", yml: "application/yaml", svg: "image/svg+xml", png: "image/png",
  jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp", ico: "image/x-icon",
  avif: "image/avif", pdf: "application/pdf", zip: "application/zip", gz: "application/gzip",
  tar: "application/x-tar", mp4: "video/mp4", webm: "video/webm", mp3: "audio/mpeg", wav: "audio/wav",
  woff: "font/woff", woff2: "font/woff2", wasm: "application/wasm",
};

export function contentTypeFor(file: string): string {
  return TYPES[path.extname(file).slice(1).toLowerCase()] ?? "application/octet-stream";
}
