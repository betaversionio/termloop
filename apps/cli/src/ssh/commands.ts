import fs from "fs";
import { header } from "../theme.js";
import os from "os";
import path from "path";
import type { Command } from "commander";
import * as p from "@clack/prompts";
import type { ServerConnection, ServerConnectionInput, TermLoopClient } from "@termloop/client";
import { runInteractiveSession, target } from "./session.js";
import { c, connectDaemon as connect, orExit, run, shellQuote, spinner, type DaemonOpts } from "../ui.js";

const ADD_NEW = "__termloop_add_new__" as const;

export function registerSshCommands(program: Command): void {
  const ssh = program
    .command("ssh")
    .description("Pick, add and open saved SSH connections right in this terminal")
    .argument("[target]", "connection name, id, or user@host — omit to pick interactively")
    .option("--daemon-port <number>", "Daemon port to use if one needs to be started", "3721")
    .addHelpText(
      "after",
      `
Examples:
  $ termloop ssh                 pick a saved connection and open a shell
  $ termloop ssh prod-db         open the connection named "prod-db"
  $ termloop ssh add             add a new connection (interactive)
  $ termloop ssh ls              list saved connections
  $ termloop ssh rm prod-db      remove a connection

Connections are shared with the TermLoop browser UI.`
    )
    .action(
      run(async (query: string | undefined, opts: DaemonOpts) => {
        const client = await connect(opts);
        const conn = await resolveConnection(client, query);
        await runInteractiveSession(client, conn);
      })
    );

  ssh
    .command("add")
    .description("Add a new SSH connection")
    .argument("[destination]", "user@host[:port] to prefill")
    .option("-n, --name <name>", "display name")
    .option("-k, --key <path>", "authenticate with this private key file")
    .option("--no-test", "skip the connection test before saving")
    .option("--no-connect", "don't offer to open a session after saving")
    .action(
      run(async (destination: string | undefined, opts: AddOpts, cmd: Command) => {
        const client = await connect(cmd.optsWithGlobals<DaemonOpts>());
        p.intro(header("Add SSH connection"));
        const conn = await addConnectionFlow(client, { ...opts, destination });
        if (!conn) return;
        if (opts.connect !== false && process.stdin.isTTY) {
          const go = orExit(await p.confirm({ message: `Connect to ${conn.name} now?` }));
          if (go) {
            p.outro("");
            await runInteractiveSession(client, conn);
            return;
          }
        }
        p.outro(`Open it any time with ${c.accent(`termloop ssh ${shellQuote(conn.name)}`)}`);
      })
    );

  ssh
    .command("list")
    .alias("ls")
    .description("List saved SSH connections")
    .option("--json", "print as JSON")
    .action(
      run(async (opts: { json?: boolean }, cmd: Command) => {
        const client = await connect(cmd.optsWithGlobals<DaemonOpts>());
        const conns = sortByName(await client.connections.list());

        if (opts.json) {
          const safe = conns.map(({ id, name, host, port, username, authMethod, tags }) => ({
            id, name, host, port, username, authMethod, tags,
          }));
          console.log(JSON.stringify(safe, null, 2));
          return;
        }

        if (conns.length === 0) {
          console.log(`\n  No saved connections. Add one with ${c.accent("termloop ssh add")}\n`);
          return;
        }

        const nameW = Math.max(4, ...conns.map((x) => x.name.length));
        const destW = Math.max(11, ...conns.map((x) => target(x).length));
        console.log();
        console.log(c.dim(`  ${"NAME".padEnd(nameW)}  ${"DESTINATION".padEnd(destW)}  AUTH      TAGS`));
        for (const x of conns) {
          const auth = x.authMethod === "key" ? "key" : "password";
          console.log(
            `  ${c.bold(x.name.padEnd(nameW))}  ${target(x).padEnd(destW)}  ${auth.padEnd(8)}  ${c.dim((x.tags ?? []).join(", "))}`
          );
        }
        console.log();
      })
    );

  ssh
    .command("remove")
    .alias("rm")
    .description("Remove a saved SSH connection")
    .argument("[target]", "connection name, id, or user@host — omit to pick interactively")
    .option("-y, --yes", "don't ask for confirmation")
    .action(
      run(async (query: string | undefined, opts: { yes?: boolean }, cmd: Command) => {
        const client = await connect(cmd.optsWithGlobals<DaemonOpts>());
        const conn = await resolveConnection(client, query, { allowAdd: false, verb: "remove" });

        if (!opts.yes) {
          const ok = orExit(
            await p.confirm({ message: `Remove ${c.bold(conn.name)} (${target(conn)})?`, initialValue: false })
          );
          if (!ok) return;
        }

        await client.connections.delete(conn.id);
        console.log(`  ${c.success("✔")} Removed ${conn.name}`);
      })
    );
}

// ── Resolving & picking ─────────────────────────────────────────────────────

function sortByName(conns: ServerConnection[]): ServerConnection[] {
  return [...conns].sort((a, b) => a.name.localeCompare(b.name));
}

function parseDestination(dest: string): { username?: string; host: string; port?: number } {
  let rest = dest;
  let username: string | undefined;
  const at = rest.lastIndexOf("@");
  if (at !== -1) {
    username = rest.slice(0, at);
    rest = rest.slice(at + 1);
  }
  // host:port, but leave bare IPv6 addresses alone; [v6]:port is supported.
  let port: number | undefined;
  const bracketed = rest.match(/^\[(.+)\](?::(\d+))?$/);
  if (bracketed) {
    rest = bracketed[1];
    if (bracketed[2]) port = parseInt(bracketed[2]);
  } else if ((rest.match(/:/g) ?? []).length === 1) {
    const [h, p] = rest.split(":");
    if (/^\d+$/.test(p)) {
      rest = h;
      port = parseInt(p);
    }
  }
  return { username, host: rest, port };
}

/** Finds connections matching a user-typed query, most specific match kind first. */
function findMatches(conns: ServerConnection[], query: string): ServerConnection[] {
  const q = query.toLowerCase();

  const byId = conns.filter((x) => x.id === query);
  if (byId.length) return byId;

  const byName = conns.filter((x) => x.name.toLowerCase() === q);
  if (byName.length) return byName;

  const dest = parseDestination(query);
  const byDest = conns.filter(
    (x) =>
      x.host.toLowerCase() === dest.host.toLowerCase() &&
      (!dest.username || x.username === dest.username) &&
      (!dest.port || x.port === dest.port)
  );
  if (byDest.length) return byDest;

  return conns.filter(
    (x) =>
      x.name.toLowerCase().includes(q) ||
      x.host.toLowerCase().includes(q) ||
      (x.tags ?? []).some((t) => t.toLowerCase() === q)
  );
}

export async function resolveConnection(
  client: TermLoopClient,
  query: string | undefined,
  { allowAdd = true, verb = "connect to" }: { allowAdd?: boolean; verb?: string } = {}
): Promise<ServerConnection> {
  const all = sortByName(await client.connections.list());
  const candidates = query ? findMatches(all, query) : all;

  if (query && candidates.length === 1) return candidates[0];

  if (!process.stdin.isTTY) {
    if (!query) throw new Error("No connection given. Pass a name, e.g. `termloop ssh <name>`.");
    throw new Error(
      candidates.length === 0
        ? `No saved connection matches "${query}".`
        : `"${query}" matches ${candidates.length} connections: ${candidates.map((x) => x.name).join(", ")}`
    );
  }

  if (candidates.length === 0) {
    if (!allowAdd) throw new Error(query ? `No saved connection matches "${query}".` : "No saved connections.");
    const msg = query
      ? `No saved connection matches "${query}". Add it now?`
      : "You don't have any saved connections yet. Add one now?";
    if (!orExit(await p.confirm({ message: msg }))) process.exit(0);
    const created = await addConnectionFlow(client, { destination: query, test: true });
    if (!created) process.exit(0);
    return created;
  }

  const options: { value: ServerConnection | typeof ADD_NEW; label: string; hint?: string }[] = candidates.map(
    (x) => ({
      value: x,
      label: x.name,
      hint: [target(x), ...(x.tags ?? []).map((t) => `#${t}`)].join("  "),
    })
  );
  if (allowAdd) options.push({ value: ADD_NEW, label: c.success("+ Add a new connection") });

  const picked = orExit(
    await p.autocomplete<ServerConnection | typeof ADD_NEW>({
      message: query ? `Several connections match "${query}" — which one?` : `Which server do you want to ${verb}?`,
      placeholder: "Type to filter...",
      options,
      maxItems: 12,
      filter: (search, opt) => {
        if (opt.value === ADD_NEW) return true;
        const conn = opt.value as ServerConnection;
        const hay = `${conn.name} ${target(conn)} ${(conn.tags ?? []).join(" ")}`.toLowerCase();
        return search
          .toLowerCase()
          .split(/\s+/)
          .every((term) => hay.includes(term));
      },
    })
  );

  if (picked === ADD_NEW) {
    const created = await addConnectionFlow(client, { test: true });
    if (!created) process.exit(0);
    return created;
  }
  return picked;
}

// ── Adding ──────────────────────────────────────────────────────────────────

interface AddOpts {
  destination?: string;
  name?: string;
  key?: string;
  test?: boolean;
  connect?: boolean;
}

const KEY_AUTH_FILE = "file";
const KEY_AUTH_PASSWORD = "password";

function expandHome(file: string): string {
  return file.replace(/^~(?=$|[/\\])/, os.homedir());
}

function defaultKeyPath(): string | undefined {
  for (const name of ["id_ed25519", "id_ecdsa", "id_rsa"]) {
    const file = path.join(os.homedir(), ".ssh", name);
    if (fs.existsSync(file)) return `~/.ssh/${name}`;
  }
  return undefined;
}

/** True if the private key is passphrase-protected (PEM or OpenSSH format). */
function isEncryptedKey(content: string): boolean {
  if (/Proc-Type:\s*4,ENCRYPTED|BEGIN ENCRYPTED PRIVATE KEY/.test(content)) return true;
  const m = content.match(/-----BEGIN OPENSSH PRIVATE KEY-----([\s\S]+?)-----END OPENSSH PRIVATE KEY-----/);
  if (!m) return false;
  try {
    const buf = Buffer.from(m[1].replace(/\s+/g, ""), "base64");
    const magic = "openssh-key-v1\0";
    if (buf.subarray(0, magic.length).toString("latin1") !== magic) return false;
    const len = buf.readUInt32BE(magic.length);
    const cipher = buf.subarray(magic.length + 4, magic.length + 4 + len).toString("latin1");
    return cipher !== "none";
  } catch {
    return false;
  }
}

function readKeyFile(file: string): string {
  const full = expandHome(file.trim());
  if (!fs.existsSync(full)) throw new Error(`Key file not found: ${full}`);
  const content = fs.readFileSync(full, "utf-8");
  if (!/-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(content)) {
    throw new Error(`${full} doesn't look like a private key${full.endsWith(".pub") ? " (that's the public key)" : ""}.`);
  }
  return content;
}

export async function addConnectionFlow(client: TermLoopClient, opts: AddOpts): Promise<ServerConnection | null> {
  const prefill = opts.destination ? parseDestination(opts.destination) : undefined;

  const hostInput = orExit(
    await p.text({
      message: "Host",
      placeholder: "example.com, 10.0.0.5 or user@host:port",
      initialValue: prefill ? [prefill.host, prefill.port].filter(Boolean).join(":") : undefined,
      validate: (v) => (!v?.trim() ? "Host is required" : undefined),
    })
  ).trim();
  const dest = parseDestination(hostInput);

  const port = parseInt(
    orExit(
      await p.text({
        message: "Port",
        initialValue: String(dest.port ?? prefill?.port ?? 22),
        validate: (v) => {
          const n = Number(v);
          return Number.isInteger(n) && n > 0 && n < 65536 ? undefined : "Enter a port between 1 and 65535";
        },
      })
    )
  );

  const username = orExit(
    await p.text({
      message: "Username",
      initialValue: dest.username ?? prefill?.username ?? os.userInfo().username,
      validate: (v) => (!v?.trim() ? "Username is required" : undefined),
    })
  ).trim();

  const name = orExit(
    await p.text({
      message: "Name",
      initialValue: opts.name ?? dest.host,
      validate: (v) => (!v?.trim() ? "Name is required" : undefined),
    })
  ).trim();

  let auth: Pick<ServerConnectionInput, "authMethod" | "password" | "privateKey" | "passphrase" | "keychainKeyId">;

  if (opts.key) {
    auth = await keyFileAuth(opts.key);
  } else {
    const keys = await client.keychain.list().catch(() => []);
    const method = orExit(
      await p.select<string>({
        message: "Authentication",
        options: [
          { value: KEY_AUTH_FILE, label: "Private key file", hint: defaultKeyPath() },
          { value: KEY_AUTH_PASSWORD, label: "Password" },
          ...keys.map((k) => ({ value: `keychain:${k.id}`, label: `Keychain key: ${k.name}` })),
        ],
      })
    );

    if (method === KEY_AUTH_PASSWORD) {
      const password = orExit(await p.password({ message: "Password", mask: "•" }));
      auth = { authMethod: "password", password };
    } else if (method === KEY_AUTH_FILE) {
      const file = orExit(
        await p.text({
          message: "Private key path",
          initialValue: defaultKeyPath() ?? "~/.ssh/",
          validate: (v) => {
            try {
              readKeyFile(v ?? "");
              return undefined;
            } catch (err) {
              return (err as Error).message;
            }
          },
        })
      );
      auth = await keyFileAuth(file);
    } else {
      auth = { authMethod: "key", keychainKeyId: method.slice("keychain:".length) };
    }
  }

  const input: ServerConnectionInput = { name, host: dest.host, port, username, ...auth };

  if (opts.test !== false) {
    const s = spinner();
    s.start(`Testing ${target(input)}`);
    try {
      await client.connections.testInput(input);
      s.stop(`${c.success("Connected")} to ${target(input)}`);
    } catch (err) {
      s.error(`Couldn't connect: ${(err as Error).message}`);
      const keep = orExit(await p.confirm({ message: "Save it anyway?", initialValue: false }));
      if (!keep) return null;
    }
  }

  const created = await client.connections.create(input);
  p.log.success(`Saved ${c.bold(created.name)}`);
  return created;
}

async function keyFileAuth(file: string): Promise<{ authMethod: "key"; privateKey: string; passphrase?: string }> {
  const privateKey = readKeyFile(file);
  if (!isEncryptedKey(privateKey)) return { authMethod: "key", privateKey };
  const passphrase = orExit(await p.password({ message: "Key passphrase", mask: "•" }));
  return { authMethod: "key", privateKey, passphrase };
}
