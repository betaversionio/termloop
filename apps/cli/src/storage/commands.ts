import fs from "fs";
import { header } from "../theme.js";
import os from "os";
import path from "path";
import type { Command } from "commander";
import { openBrowser } from "../openBrowser.js";
import * as p from "@clack/prompts";
import type { StorageCredential, StorageCredentialInput, TermLoopClient } from "@termloop/client";
import { c, connectDaemon, formatBytes, orExit, run, shellQuote, spinner, type DaemonOpts } from "../ui.js";
import {
  findStorage,
  formatRemote,
  isRemote,
  parseRemote,
  pickBucket,
  pickStorage,
  providerLabel,
  type Remote,
} from "./remote.js";
import { downloadObject, isRemoteFolder, listRecursive, uploadFile, walkLocal } from "./transfer.js";

export function registerStorageCommands(program: Command): void {
  const storage = program
    .command("storage")
    .alias("bucket")
    .description("Browse and manage your cloud storage buckets (S3, R2, MinIO, GCS)")
    .option("--daemon-port <number>", "Daemon port to use if one needs to be started", "3721")
    .addHelpText(
      "after",
      `
Paths:
  <storage>:<bucket>/<path>   e.g.  prod-s3:assets/img/logo.png
  <storage>:/<path>           same, in the storage's default bucket
  <storage>:                  root of the default bucket  (with ls: the bucket list)

Examples:
  $ termloop storage                              browse interactively
  $ termloop storage add                          add an S3 / R2 / MinIO / GCS account
  $ termloop storage ls                           list storage accounts
  $ termloop storage ls prod-s3:                  list buckets
  $ termloop storage ls prod-s3:assets/img        list a folder (-r for everything below)
  $ termloop storage get prod-s3:assets/a.png .   download a file (-r for a folder)
  $ termloop storage put ./dist prod-s3:assets/ -r
  $ termloop storage url prod-s3:assets/a.png     print a presigned link (1h)
  $ termloop storage delete prod-s3:assets/old/ -r

Storage accounts are shared with the TermLoop browser UI.`
    )
    .action(
      run(async (opts: DaemonOpts) => {
        const client = await connectDaemon(opts);
        await explore(client);
      })
    );

  const sub = (name: string) => storage.command(name);
  const daemon = (cmd: Command) => connectDaemon(cmd.optsWithGlobals<DaemonOpts>());

  sub("add")
    .description("Add a storage account")
    .action(
      run(async (_opts: unknown, cmd: Command) => {
        const client = await daemon(cmd);
        p.intro(header("Add storage"));
        const cred = await addStorageFlow(client);
        p.outro(cred ? `Browse it with ${c.accent(`termloop storage ls ${shellQuote(cred.name)}:`)}` : "Nothing saved.");
      })
    );

  sub("list")
    .alias("ls")
    .description("List storage accounts, a storage's buckets, or a folder's contents")
    .argument("[path]", "<storage>:  or  <storage>:<bucket>/<folder>")
    .option("-r, --recursive", "list everything below the folder")
    .option("--json", "print as JSON")
    .action(
      run(async (arg: string | undefined, opts: { recursive?: boolean; json?: boolean }, cmd: Command) => {
        const client = await daemon(cmd);
        await listCmd(client, arg, opts);
      })
    );

  sub("remove")
    .alias("rm")
    .description("Remove a saved storage account (doesn't touch any bucket data)")
    .argument("[name]", "storage name — omit to pick")
    .option("-y, --yes", "don't ask for confirmation")
    .action(
      run(async (name: string | undefined, opts: { yes?: boolean }, cmd: Command) => {
        const client = await daemon(cmd);
        const cred = name ? findStorage(await client.storage.list(), name) : await pickStorage(client, "Remove which storage?");
        if (!cred) throw new Error("No storage accounts saved.");
        if (!opts.yes) {
          requireTty("Pass -y to confirm.");
          const ok = orExit(await p.confirm({ message: `Remove ${c.bold(cred.name)} from TermLoop? (bucket data is left alone)`, initialValue: false }));
          if (!ok) return;
        }
        await client.storage.delete(cred.id);
        console.log(`  ${c.success("✔")} Removed ${cred.name}`);
      })
    );

  sub("get")
    .alias("download")
    .description("Download a file or folder")
    .argument("<remote>", "<storage>:<bucket>/<path>")
    .argument("[local]", "destination file or directory (default: current directory)")
    .option("-r, --recursive", "download a whole folder")
    .action(
      run(async (remote: string, local: string | undefined, opts: { recursive?: boolean }, cmd: Command) => {
        const client = await daemon(cmd);
        await getCmd(client, await parseRemote(client, remote), local, !!opts.recursive);
      })
    );

  sub("put")
    .alias("upload")
    .description("Upload files or folders")
    .argument("<sources...>", "local files/folders, followed by the <storage>:<bucket>/<path> destination")
    .option("-r, --recursive", "upload folders")
    .action(
      run(async (args: string[], opts: { recursive?: boolean }, cmd: Command) => {
        if (args.length < 2 || !isRemote(args[args.length - 1])) {
          throw new Error("Usage: termloop storage put <local...> <storage>:<bucket>/<path>");
        }
        const client = await daemon(cmd);
        const dest = await parseRemote(client, args[args.length - 1]);
        await putCmd(client, args.slice(0, -1), dest, !!opts.recursive);
      })
    );

  sub("url")
    .description("Print a presigned link to a file (valid for 1 hour)")
    .argument("<remote>", "<storage>:<bucket>/<path>")
    .option("--inline", "link displays in the browser instead of downloading")
    .option("-o, --open", "open the link in your browser")
    .action(
      run(async (remote: string, opts: { inline?: boolean; open?: boolean }, cmd: Command) => {
        const client = await daemon(cmd);
        const r = await parseRemote(client, remote);
        if (!r.path || r.path.endsWith("/")) throw new Error("url needs a file path, not a folder.");
        const url = await client.storage.signedUrl(r.cred.id, r.bucket, r.path, { inline: opts.inline || opts.open });
        console.log(url);
        if (opts.open) await openBrowser(url);
      })
    );

  sub("delete")
    .alias("del")
    .description("Delete a file, or a folder with -r")
    .argument("<remote>", "<storage>:<bucket>/<path>")
    .option("-r, --recursive", "delete a folder and everything in it")
    .option("-y, --yes", "don't ask for confirmation")
    .action(
      run(async (remote: string, opts: { recursive?: boolean; yes?: boolean }, cmd: Command) => {
        const client = await daemon(cmd);
        await deleteCmd(client, await parseRemote(client, remote), opts);
      })
    );
}

function requireTty(hint: string): void {
  if (!process.stdin.isTTY) throw new Error(`This needs confirmation and stdin isn't a terminal. ${hint}`);
}

const asFolder = (prefix: string) => (prefix && !prefix.endsWith("/") ? `${prefix}/` : prefix);
const baseName = (key: string) => key.replace(/\/+$/, "").split("/").pop() || key;

// ── ls ──────────────────────────────────────────────────────────────────────

async function listCmd(client: TermLoopClient, arg: string | undefined, opts: { recursive?: boolean; json?: boolean }) {
  const print = (rows: unknown) => console.log(JSON.stringify(rows, null, 2));

  if (!arg) {
    const all = [...(await client.storage.list())].sort((a, b) => a.name.localeCompare(b.name));
    if (opts.json) {
      return print(all.map(({ id, name, type, provider, defaultBucket }) => ({ id, name, type, provider, defaultBucket })));
    }
    if (all.length === 0) {
      console.log(`\n  No storage accounts. Add one with ${c.accent("termloop storage add")}\n`);
      return;
    }
    const w = Math.max(4, ...all.map((x) => x.name.length));
    console.log(`\n${c.dim(`  ${"NAME".padEnd(w)}  ${"PROVIDER".padEnd(14)}  DEFAULT BUCKET`)}`);
    for (const x of all) {
      console.log(`  ${c.bold(x.name.padEnd(w))}  ${providerLabel(x).padEnd(14)}  ${x.defaultBucket ?? c.dim("—")}`);
    }
    console.log();
    return;
  }

  // "name:" (nothing after the colon) → that storage's buckets.
  if (/^[^:]+:$/.test(arg)) {
    const cred = findStorage(await client.storage.list(), arg.slice(0, -1));
    const buckets = (await client.storage.buckets(cred.id)).sort((a, b) => a.name.localeCompare(b.name));
    if (opts.json) return print(buckets);
    for (const b of buckets) {
      const tag = b.name === cred.defaultBucket ? c.dim("  (default)") : "";
      console.log(`  ${c.accent(b.name)}${tag}`);
    }
    if (buckets.length === 0) console.log(c.dim("  (no buckets)"));
    return;
  }

  const r = await parseRemote(client, arg);
  const prefix = asFolder(r.path);

  if (opts.recursive) {
    const all = await listRecursive(client, r, prefix);
    if (opts.json) return print(all);
    let total = 0;
    for (const o of all) {
      total += o.size;
      console.log(`  ${formatBytes(o.size).padStart(8)}  ${o.key.slice(prefix.length)}`);
    }
    console.log(c.dim(`\n  ${all.length} file${all.length === 1 ? "" : "s"}, ${formatBytes(total)}`));
    return;
  }

  const folders: string[] = [];
  const objects: { key: string; name: string; size: number; lastModified: string }[] = [];
  let token: string | undefined;
  do {
    const page = await client.storage.objects(r.cred.id, r.bucket, prefix, token);
    folders.push(...page.folders);
    objects.push(...page.objects.filter((o) => !o.key.endsWith("/")));
    token = page.isTruncated ? page.nextContinuationToken : undefined;
  } while (token);

  if (opts.json) return print({ folders, objects });
  if (!folders.length && !objects.length) {
    console.log(c.dim(`  (empty) ${formatRemote({ ...r, path: prefix })}`));
    return;
  }
  for (const f of folders) console.log(`  ${"".padStart(8)}  ${"".padEnd(16)}  ${c.accent(baseName(f) + "/")}`);
  for (const o of objects) {
    const when = o.lastModified ? new Date(o.lastModified).toISOString().slice(0, 16).replace("T", " ") : "";
    console.log(`  ${formatBytes(o.size).padStart(8)}  ${c.dim(when.padEnd(16))}  ${o.name}`);
  }
}

// ── get / put / delete ──────────────────────────────────────────────────────

async function getCmd(client: TermLoopClient, r: Remote, local: string | undefined, recursive: boolean): Promise<void> {
  const folderLike = !r.path || r.path.endsWith("/");

  if (!folderLike && !recursive) {
    let dest = local ?? baseName(r.path);
    if (local && (local.endsWith("/") || local.endsWith(path.sep) || isDir(local))) dest = path.join(local, baseName(r.path));
    const s = spinner();
    s.start(`Downloading ${formatRemote(r)}`);
    try {
      const size = await downloadObject(client, r, r.path, dest);
      s.stop(`${c.success("Downloaded")} ${dest} ${c.dim(`(${formatBytes(size)})`)}`);
    } catch (err) {
      const folder = await isRemoteFolder(client, r).catch(() => false);
      s.error(folder ? `${formatRemote(r)} is a folder — add -r to download it.` : (err as Error).message);
      process.exitCode = 1;
    }
    return;
  }

  const prefix = asFolder(r.path);
  const baseDir = path.resolve(local ?? (prefix ? baseName(prefix) : r.bucket));
  const s = spinner();
  s.start(`Listing ${formatRemote({ ...r, path: prefix })}`);
  const objects = await listRecursive(client, r, prefix);
  if (objects.length === 0) {
    s.error("Nothing to download — the folder is empty or doesn't exist.");
    process.exitCode = 1;
    return;
  }

  const total = objects.reduce((n, o) => n + o.size, 0);
  let done = 0;
  let bytes = 0;
  for (const o of objects) {
    const dest = path.resolve(baseDir, o.key.slice(prefix.length));
    // A key like "../../x" must not escape the destination directory.
    if (!dest.startsWith(baseDir + path.sep)) continue;
    s.message(`Downloading ${done + 1}/${objects.length} ${c.dim(`(${formatBytes(bytes)} / ${formatBytes(total)})`)}`);
    bytes += await downloadObject(client, r, o.key, dest);
    done++;
  }
  s.stop(`${c.success("Downloaded")} ${done} file${done === 1 ? "" : "s"} (${formatBytes(bytes)}) to ${path.relative(process.cwd(), baseDir) || "."}`);
}

async function putCmd(client: TermLoopClient, sources: string[], dest: Remote, recursive: boolean): Promise<void> {
  const jobs: { file: string; key: string }[] = [];
  const stats = sources.map((src) => {
    const full = path.resolve(src.replace(/^~(?=$|[/\\])/, os.homedir()));
    if (!fs.existsSync(full)) throw new Error(`No such file or folder: ${src}`);
    return { src, full, dir: fs.statSync(full).isDirectory() };
  });

  // Upload *into* dest when it's clearly a folder; otherwise a single file is renamed to dest.
  const intoFolder =
    sources.length > 1 ||
    stats.some((x) => x.dir) ||
    !dest.path ||
    dest.path.endsWith("/") ||
    (await isRemoteFolder(client, dest));
  const prefix = intoFolder ? asFolder(dest.path) : dest.path;

  for (const { src, full, dir } of stats) {
    if (dir) {
      if (!recursive) throw new Error(`${src} is a folder — add -r to upload it.`);
      for (const rel of walkLocal(full)) jobs.push({ file: path.join(full, rel), key: `${prefix}${path.basename(full)}/${rel}` });
    } else {
      jobs.push({ file: full, key: intoFolder ? prefix + path.basename(full) : prefix });
    }
  }

  if (jobs.length === 0) {
    console.log(c.dim("  Nothing to upload."));
    return;
  }

  const s = spinner();
  s.start(`Uploading to ${formatRemote({ ...dest, path: intoFolder ? prefix : dest.path })}`);
  let bytes = 0;
  for (const [i, job] of jobs.entries()) {
    s.message(`Uploading ${i + 1}/${jobs.length} ${c.dim(job.key)}`);
    try {
      bytes += await uploadFile(client, dest, job.file, job.key);
    } catch (err) {
      s.error(`Failed on ${job.key}: ${(err as Error).message}`);
      throw new Error(`Uploaded ${i} of ${jobs.length} files before failing.`);
    }
  }
  const where = jobs.length === 1 ? formatRemote({ ...dest, path: jobs[0].key }) : formatRemote({ ...dest, path: prefix });
  s.stop(`${c.success("Uploaded")} ${jobs.length} file${jobs.length === 1 ? "" : "s"} (${formatBytes(bytes)}) → ${where}`);
}

/** Returns false if the user declined the confirmation. */
async function deleteCmd(client: TermLoopClient, r: Remote, opts: { recursive?: boolean; yes?: boolean }): Promise<boolean> {
  if (!r.path) throw new Error("Refusing to delete a whole bucket — give a path inside it.");

  const folder = r.path.endsWith("/") || (await isRemoteFolder(client, r));
  if (folder && !opts.recursive) throw new Error(`${formatRemote(r)} is a folder — add -r to delete it and everything in it.`);

  let what = formatRemote(r);
  if (folder) {
    const count = (await listRecursive(client, r, asFolder(r.path))).length;
    what = `${formatRemote({ ...r, path: asFolder(r.path) })} and ${count} file${count === 1 ? "" : "s"} in it`;
  }

  if (!opts.yes) {
    requireTty("Pass -y to confirm.");
    const ok = orExit(await p.confirm({ message: `Permanently delete ${c.bold(what)}?`, initialValue: false }));
    if (!ok) return false;
  }

  if (folder) await client.storage.deleteFolder(r.cred.id, r.bucket, asFolder(r.path));
  else await client.storage.deleteObject(r.cred.id, r.bucket, r.path);
  console.log(`  ${c.success("✔")} Deleted ${what}`);
  return true;
}

function isDir(file: string): boolean {
  try {
    return fs.statSync(file).isDirectory();
  } catch {
    return false;
  }
}

// ── add ─────────────────────────────────────────────────────────────────────

type Provider = StorageCredential["provider"];

async function addStorageFlow(client: TermLoopClient): Promise<StorageCredential | null> {
  const provider = orExit(
    await p.select<Provider>({
      message: "Provider",
      options: [
        { value: "s3", label: "AWS S3" },
        { value: "r2", label: "Cloudflare R2" },
        { value: "gcs", label: "Google Cloud Storage" },
        { value: "minio", label: "MinIO" },
        { value: "other", label: "Other S3-compatible", hint: "DigitalOcean Spaces, Backblaze B2, Wasabi..." },
      ],
    })
  );

  const required = (label: string) => (v: string | undefined) => (!v?.trim() ? `${label} is required` : undefined);
  const text = async (message: string, initialValue?: string, opt = false) =>
    orExit(await p.text({ message, initialValue, validate: opt ? undefined : required(message) })).trim();

  let input: StorageCredentialInput;

  if (provider === "gcs") {
    const file = await text("Service account JSON key file");
    const full = path.resolve(file.replace(/^~(?=$|[/\\])/, os.homedir()));
    let json: string;
    try {
      json = fs.readFileSync(full, "utf-8");
      const parsed = JSON.parse(json);
      if (!parsed.client_email || !parsed.private_key) throw new Error("missing client_email / private_key");
    } catch (err) {
      throw new Error(`${full} isn't a usable service account key: ${(err as Error).message}`);
    }
    const name = await text("Name", "gcs");
    const defaultBucket = await text("Default bucket (optional)", undefined, true);
    input = { type: "gcs", provider: "gcs", name, serviceAccountJson: json, defaultBucket: defaultBucket || undefined };
  } else {
    let endpointUrl: string;
    let region: string;
    if (provider === "s3") {
      region = await text("Region", process.env.AWS_REGION ?? process.env.AWS_DEFAULT_REGION ?? "us-east-1");
      endpointUrl = `https://s3.${region}.amazonaws.com`;
    } else if (provider === "r2") {
      const account = await text("Cloudflare account ID");
      endpointUrl = `https://${account}.r2.cloudflarestorage.com`;
      region = "auto";
    } else {
      endpointUrl = await text("Endpoint URL", provider === "minio" ? "http://localhost:9000" : "https://");
      region = await text("Region", "us-east-1");
    }

    // Prefill from the standard AWS env vars when present (only for AWS itself).
    const envKey = provider === "s3" ? process.env.AWS_ACCESS_KEY_ID : undefined;
    const accessKeyId = await text("Access key ID", envKey);
    const secretAccessKey =
      provider === "s3" && envKey === accessKeyId && process.env.AWS_SECRET_ACCESS_KEY
        ? process.env.AWS_SECRET_ACCESS_KEY
        : orExit(await p.password({ message: "Secret access key", mask: "•", validate: required("Secret access key") }));
    const name = await text("Name", provider === "s3" ? `aws-${region}` : provider);
    const defaultBucket = await text("Default bucket (optional)", undefined, true);
    input = { type: "s3", provider, name, endpointUrl, region, accessKeyId, secretAccessKey, defaultBucket: defaultBucket || undefined };
  }

  const s = spinner();
  s.start("Testing credentials");
  try {
    await client.storage.testInput(input);
    s.stop(c.success("Credentials work"));
  } catch (err) {
    s.error(`Test failed: ${(err as Error).message}`);
    const keep = orExit(await p.confirm({ message: "Save it anyway?", initialValue: false }));
    if (!keep) return null;
  }

  const cred = await client.storage.create(input);
  p.log.success(`Saved ${c.bold(cred.name)}`);
  return cred;
}

// ── interactive explorer ────────────────────────────────────────────────────

type Choice =
  | { kind: "up" }
  | { kind: "folder"; prefix: string }
  | { kind: "file"; key: string; size: number }
  | { kind: "more" }
  | { kind: "upload" }
  | { kind: "download-folder" }
  | { kind: "delete-folder" }
  | { kind: "switch" }
  | { kind: "exit" };

export async function explore(client: TermLoopClient): Promise<void> {
  if (!process.stdin.isTTY) throw new Error("Interactive mode needs a terminal — see `termloop storage --help`.");
  p.intro(header("Storage"));

  let cred = await pickStorage(client);
  if (!cred) {
    const add = orExit(await p.confirm({ message: "No storage accounts saved yet. Add one now?" }));
    if (!add) return;
    cred = await addStorageFlow(client);
    if (!cred) return;
  }
  let bucket = await pickBucket(client, cred);
  let prefix = "";

  for (;;) {
    const here: Remote = { cred, bucket, path: prefix };
    const folders: string[] = [];
    const files: { key: string; name: string; size: number; lastModified: string }[] = [];
    let token: string | undefined;

    // Inner loop only re-renders when "Load more" appends another page.
    let choice: Choice;
    for (;;) {
      const page = await client.storage.objects(cred.id, bucket, prefix, token);
      folders.push(...page.folders);
      files.push(...page.objects.filter((o) => !o.key.endsWith("/")));
      token = page.isTruncated ? page.nextContinuationToken : undefined;

      const options: { value: string; label: string; hint?: string }[] = [];
      const choices = new Map<string, Choice>();
      const add = (value: Choice, label: string, hint?: string) => {
        const id = String(choices.size);
        choices.set(id, value);
        options.push({ value: id, label, hint });
      };
      if (prefix) add({ kind: "up" }, c.dim(".."));
      for (const f of folders) add({ kind: "folder", prefix: f }, c.accent(`${baseName(f)}/`));
      for (const o of files) {
        const when = o.lastModified ? new Date(o.lastModified).toISOString().slice(0, 10) : "";
        add({ kind: "file", key: o.key, size: o.size }, o.name, `${formatBytes(o.size)}  ${when}`);
      }
      if (token) add({ kind: "more" }, c.warn("… load more"));
      add({ kind: "upload" }, c.success("↑ Upload here…"));
      if (prefix) {
        add({ kind: "download-folder" }, "↓ Download this folder");
        add({ kind: "delete-folder" }, c.error("✖ Delete this folder"));
      }
      add({ kind: "switch" }, "⇄ Switch bucket / storage");
      add({ kind: "exit" }, c.dim("Exit"));

      const picked = orExit(
        await p.autocomplete<string>({
          message: `${c.bold(formatRemote(here))}  ${c.dim(`${folders.length} folders, ${files.length} files`)}`,
          placeholder: "Type to filter, Enter to open",
          options,
          maxItems: 15,
          filter: (search, opt) => {
            const v = choices.get(opt.value)!;
            if (v.kind !== "folder" && v.kind !== "file") return true; // actions always visible
            const name = baseName(v.kind === "folder" ? v.prefix : v.key);
            return name.toLowerCase().includes(search.toLowerCase());
          },
        })
      );
      choice = choices.get(picked)!;
      if (choice.kind !== "more") break;
    }

    try {
      switch (choice.kind) {
        case "exit":
          p.outro("Bye!");
          return;
        case "up":
          prefix = prefix.replace(/[^/]+\/$/, "");
          break;
        case "folder":
          prefix = choice.prefix;
          break;
        case "switch": {
          const next = await pickStorage(client);
          if (next) cred = next;
          bucket = await pickBucket(client, cred);
          prefix = "";
          break;
        }
        case "upload": {
          const src = orExit(
            await p.text({
              message: `Upload which file or folder to ${formatRemote(here)}?`,
              placeholder: "./path/to/file",
              validate: (v) => {
                const full = (v ?? "").trim().replace(/^~(?=$|[/\\])/, os.homedir());
                return full && fs.existsSync(full) ? undefined : "No such file or folder";
              },
            })
          ).trim();
          await putCmd(client, [src], { ...here, path: prefix || "" }, true);
          break;
        }
        case "download-folder":
          await getCmd(client, here, undefined, true);
          break;
        case "delete-folder":
          if (await deleteCmd(client, here, { recursive: true })) prefix = prefix.replace(/[^/]+\/$/, "");
          break;
        case "file":
          await fileActions(client, { cred, bucket, path: choice.key }, choice.size);
          break;
      }
    } catch (err) {
      p.log.error((err as Error).message);
    }
  }
}

async function fileActions(client: TermLoopClient, r: Remote, size: number): Promise<void> {
  const action = orExit(
    await p.select<string>({
      message: `${c.bold(baseName(r.path))} ${c.dim(formatBytes(size))}`,
      options: [
        { value: "download", label: `Download to ./${baseName(r.path)}` },
        { value: "open", label: "Open in browser" },
        { value: "url", label: "Show presigned link", hint: "valid 1h" },
        { value: "delete", label: c.error("Delete") },
        { value: "back", label: c.dim("Back") },
      ],
    })
  );

  if (action === "download") {
    const dest = baseName(r.path);
    if (fs.existsSync(dest)) {
      const ok = orExit(await p.confirm({ message: `./${dest} exists — overwrite?`, initialValue: false }));
      if (!ok) return;
    }
    await getCmd(client, r, dest, false);
  } else if (action === "open") {
    await openBrowser(await client.storage.signedUrl(r.cred.id, r.bucket, r.path, { inline: true }));
    p.log.info("Opened in your browser.");
  } else if (action === "url") {
    p.log.message(await client.storage.signedUrl(r.cred.id, r.bucket, r.path));
  } else if (action === "delete") {
    await deleteCmd(client, r, {});
  }
}
