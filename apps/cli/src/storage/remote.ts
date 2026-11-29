import * as p from "@clack/prompts";
import type { StorageCredential, TermLoopClient } from "@termloop/client";
import { orExit, spinner } from "../ui.js";

/** A parsed `<storage>:<bucket>/<key-or-prefix>` reference. */
export interface Remote {
  cred: StorageCredential;
  bucket: string;
  /** Object key or folder prefix inside the bucket ("" = bucket root). */
  path: string;
}

export function isRemote(arg: string): boolean {
  // "C:\..." is a Windows drive path, not a storage named "C".
  return arg.includes(":") && !/^[a-zA-Z]:[\\/]/.test(arg);
}

export function formatRemote(r: { cred: StorageCredential; bucket: string; path: string }): string {
  return `${r.cred.name}:${r.bucket}${r.path ? `/${r.path}` : ""}`;
}

export function providerLabel(cred: StorageCredential): string {
  return (
    { s3: "AWS S3", r2: "Cloudflare R2", minio: "MinIO", other: "S3-compatible", gcs: "Google Cloud" } as const
  )[cred.provider];
}

/** Finds a saved storage by id, exact name, or a unique case-insensitive prefix of its name. */
export function findStorage(all: StorageCredential[], query: string): StorageCredential {
  const q = query.toLowerCase();
  const exact = all.filter((x) => x.id === query || x.name.toLowerCase() === q);
  if (exact.length === 1) return exact[0];
  const partial = all.filter((x) => x.name.toLowerCase().startsWith(q));
  if (partial.length === 1) return partial[0];
  if (all.length === 0) throw new Error("No storage accounts saved yet. Add one with `termloop storage add`.");
  throw new Error(
    partial.length > 1
      ? `"${query}" matches several storages: ${partial.map((x) => x.name).join(", ")}`
      : `No storage named "${query}". Saved: ${all.map((x) => x.name).join(", ")}`
  );
}

/**
 * Parses a remote path:
 *   storage:bucket/some/key   explicit bucket
 *   storage:/some/key         the storage's default bucket
 *   storage:                  root of the default bucket
 * With `requireBucket: false`, a missing default bucket isn't an error.
 */
export async function parseRemote(
  client: TermLoopClient,
  arg: string,
  { requireBucket = true }: { requireBucket?: boolean } = {}
): Promise<Remote & { hasBucket: boolean }> {
  const colon = arg.indexOf(":");
  if (colon <= 0) throw new Error(`"${arg}" isn't a storage path — use <storage>:<bucket>/<path>`);

  const cred = findStorage(await client.storage.list(), arg.slice(0, colon));
  const rest = arg.slice(colon + 1);
  let bucket: string;
  let path: string;
  if (rest === "" || rest.startsWith("/")) {
    bucket = "";
    path = rest.replace(/^\/+/, "");
  } else {
    const slash = rest.indexOf("/");
    bucket = slash === -1 ? rest : rest.slice(0, slash);
    path = slash === -1 ? "" : rest.slice(slash + 1);
  }

  if (!bucket) {
    if (cred.defaultBucket) bucket = cred.defaultBucket;
    else if (requireBucket) {
      throw new Error(`"${cred.name}" has no default bucket — name one: ${cred.name}:<bucket>/${path}`);
    }
  }
  return { cred, bucket, path, hasBucket: !!bucket };
}

export async function pickStorage(client: TermLoopClient, message = "Which storage?"): Promise<StorageCredential | null> {
  const all = [...(await client.storage.list())].sort((a, b) => a.name.localeCompare(b.name));
  if (all.length === 0) return null;
  if (all.length === 1) return all[0];
  const id = orExit(
    await p.select<string>({
      message,
      options: all.map((x) => ({ value: x.id, label: x.name, hint: providerLabel(x) })),
    })
  );
  return all.find((x) => x.id === id)!;
}

export async function pickBucket(client: TermLoopClient, cred: StorageCredential): Promise<string> {
  const s = spinner();
  s.start(`Listing buckets in ${cred.name}`);
  let buckets: string[];
  try {
    buckets = (await client.storage.buckets(cred.id)).map((b) => b.name).sort();
    s.stop(`${buckets.length} bucket${buckets.length === 1 ? "" : "s"} in ${cred.name}`);
  } catch (err) {
    // Scoped credentials often can't ListBuckets but can still use a bucket by name.
    s.error(`Couldn't list buckets: ${(err as Error).message}`);
    buckets = [];
  }

  if (buckets.length === 0) {
    return orExit(
      await p.text({
        message: "Bucket name",
        initialValue: cred.defaultBucket,
        validate: (v) => (!v?.trim() ? "Bucket is required" : undefined),
      })
    ).trim();
  }

  return orExit(
    await p.autocomplete<string>({
      message: "Which bucket?",
      placeholder: "Type to filter...",
      initialValue: cred.defaultBucket && buckets.includes(cred.defaultBucket) ? cred.defaultBucket : undefined,
      options: buckets.map((b) => ({ value: b, label: b, hint: b === cred.defaultBucket ? "default" : undefined })),
      maxItems: 12,
    })
  );
}
