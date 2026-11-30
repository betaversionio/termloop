import WebSocket from "ws";
import type {
  ApiResponse,
  NetworkInterfaceStats,
  BucketInfo,
  BucketObjectListing,
  BucketStats,
  NetworkStats,
  ProcessInfo,
  RemoteFile,
  RemotePort,
  ServerConnection,
  ServerConnectionInput,
  ServerStats,
  ServerSystemInfo,
  SSHKey,
  StorageCredential,
  StorageCredentialInput,
  TunnelInfo,
  TunnelInput,
  WsMessage,
} from "@termloop/shared";

export type {
  NetworkInterfaceStats,
  NetworkStats,
  ProcessInfo,
  BucketInfo,
  BucketObjectListing,
  BucketStats,
  RemoteFile,
  ServerConnection,
  ServerConnectionInput,
  ServerStats,
  ServerSystemInfo,
  SSHKey,
  StorageCredential,
  StorageCredentialInput,
  RemotePort,
  TunnelInfo,
  TunnelInput,
};

export interface TerminalHandle {
  readonly sessionId: string;
  write(data: string): void;
  resize(cols: number, rows: number): void;
  onData(cb: (data: string) => void): () => void;
  onClose(cb: () => void): void;
  close(): void;
}

export interface TermLoopClient {
  connections: {
    list(): Promise<ServerConnection[]>;
    get(id: string): Promise<ServerConnection>;
    create(input: ServerConnectionInput): Promise<ServerConnection>;
    update(id: string, updates: Partial<ServerConnection>): Promise<ServerConnection>;
    delete(id: string): Promise<void>;
    test(id: string): Promise<{ connected: boolean }>;
    /** Tests credentials that haven't been saved yet (throws with the SSH error on failure). */
    testInput(input: ServerConnectionInput): Promise<{ connected: boolean }>;
  };
  keychain: {
    list(): Promise<SSHKey[]>;
  };
  /** Local port forwards (`ssh -L`) hosted by the daemon — they outlive the client that made them. */
  tunnels: {
    /** Every tunnel, or just one connection's. */
    list(connectionId?: string): Promise<TunnelInfo[]>;
    create(connectionId: string, input: TunnelInput): Promise<TunnelInfo>;
    stop(id: string): Promise<void>;
    /** TCP ports listening on the server (best effort — parsed from ss/netstat). */
    remotePorts(connectionId: string): Promise<RemotePort[]>;
  };
  /** Cloud storage accounts (S3-compatible or GCS) and the buckets/objects inside them. */
  storage: {
    list(): Promise<StorageCredential[]>;
    create(input: StorageCredentialInput): Promise<StorageCredential>;
    delete(id: string): Promise<void>;
    /** Tests credentials that haven't been saved yet (throws with the provider's error on failure). */
    testInput(input: StorageCredentialInput): Promise<void>;
    buckets(credentialId: string): Promise<BucketInfo[]>;
    /** One page of objects/sub-folders directly under `prefix` ("folder/" style, "" for the root). */
    objects(credentialId: string, bucket: string, prefix?: string, token?: string): Promise<BucketObjectListing>;
    stats(credentialId: string, bucket: string): Promise<BucketStats>;
    /** Presigned GET URL (valid ~1h). `inline` asks the browser to display rather than download. */
    signedUrl(credentialId: string, bucket: string, key: string, opts?: { inline?: boolean }): Promise<string>;
    upload(
      credentialId: string,
      bucket: string,
      key: string,
      body: Uint8Array,
      contentType?: string
    ): Promise<void>;
    deleteObject(credentialId: string, bucket: string, key: string): Promise<void>;
    deleteFolder(credentialId: string, bucket: string, prefix: string): Promise<void>;
  };
  terminal: {
    open(connectionId: string, opts: { cols: number; rows: number }): Promise<TerminalHandle>;
    /** Attaches to an open session for this connection (a specific one if sessionId is given,
     * otherwise whichever is found first), or resolves null if none is open. */
    attachToActiveSession(connectionId: string, sessionId?: string): Promise<TerminalHandle | null>;
    /** Lists every currently-open session across all connections. */
    listSessions(): Promise<{ sessionId: string; connectionId: string }[]>;
  };
  sftp: {
    list(connectionId: string, path: string): Promise<RemoteFile[]>;
    readFile(connectionId: string, path: string): Promise<string>;
    writeFile(connectionId: string, path: string, content: string): Promise<void>;
    mkdir(connectionId: string, path: string): Promise<void>;
    remove(connectionId: string, path: string, isDir: boolean): Promise<void>;
    rename(connectionId: string, oldPath: string, newPath: string): Promise<void>;
  };
  stats: {
    get(connectionId: string): Promise<ServerStats>;
    systemInfo(connectionId: string): Promise<ServerSystemInfo>;
    /** Top ~100 processes by CPU. */
    processes(connectionId: string): Promise<ProcessInfo[]>;
    network(connectionId: string): Promise<NetworkStats>;
  };
  ssh: {
    /** Runs a command over the connection (no TTY) and returns its buffered output. */
    exec(connectionId: string, command: string): Promise<ExecResult>;
  };
}

export interface ExecResult {
  stdout: string;
  stderr: string;
  code: number;
}

interface TerminalSocket {
  ws: WebSocket;
  sessionId: string;
  dataListeners: Set<(data: string) => void>;
  closeListeners: Set<() => void>;
}

/** Opens a /ws/terminal socket and sends the given handshake, resolving once the server confirms
 * (or a distinguishable {error} if the server replies terminal:error — the socket is closed either way). */
function connectTerminalSocket(
  wsUrl: string,
  handshake: WsMessage
): Promise<TerminalSocket | { error: string }> {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`${wsUrl}/ws/terminal`);
    const dataListeners = new Set<(data: string) => void>();
    const closeListeners = new Set<() => void>();
    let settled = false;

    ws.on("open", () => ws.send(JSON.stringify(handshake)));

    ws.on("message", (raw) => {
      const msg: WsMessage = JSON.parse(raw.toString());
      if (msg.type === "terminal:connected" && !settled) {
        settled = true;
        resolve({ ws, sessionId: msg.sessionId ?? "", dataListeners, closeListeners });
      } else if (msg.type === "terminal:output" && msg.data) {
        for (const cb of dataListeners) cb(msg.data);
      } else if (msg.type === "terminal:error" && !settled) {
        settled = true;
        ws.close();
        resolve({ error: msg.error || "Terminal error" });
      } else if (msg.type === "terminal:close") {
        for (const cb of closeListeners) cb();
      }
    });

    ws.on("error", (err) => {
      if (!settled) {
        settled = true;
        reject(err);
      }
    });

    ws.on("close", () => {
      for (const cb of closeListeners) cb();
    });
  });
}

function terminalHandle(connectionId: string, socket: TerminalSocket): TerminalHandle {
  const { ws, sessionId, dataListeners, closeListeners } = socket;
  return {
    sessionId,
    write: (data) => ws.send(JSON.stringify({ type: "terminal:input", connectionId, data } satisfies WsMessage)),
    resize: (c, r) => ws.send(JSON.stringify({ type: "terminal:resize", connectionId, cols: c, rows: r } satisfies WsMessage)),
    onData: (cb) => {
      dataListeners.add(cb);
      return () => dataListeners.delete(cb);
    },
    onClose: (cb) => closeListeners.add(cb),
    close: () => ws.close(),
  };
}

export function createClient(opts: { baseUrl: string }): TermLoopClient {
  const baseUrl = opts.baseUrl.replace(/\/$/, "");
  const wsUrl = baseUrl.replace(/^http/, "ws");

  async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${baseUrl}/api${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...init?.headers },
    });
    const body = (await res.json()) as ApiResponse<T>;
    if (!body.success) {
      throw new Error(body.error || `Request to ${path} failed`);
    }
    return body.data as T;
  }

  return {
    connections: {
      list: () => request<ServerConnection[]>("/connections"),
      get: (id) => request<ServerConnection>(`/connections/${id}`),
      create: (input) =>
        request<ServerConnection>("/connections", {
          method: "POST",
          body: JSON.stringify(input),
        }),
      update: (id, updates) =>
        request<ServerConnection>(`/connections/${id}`, {
          method: "PUT",
          body: JSON.stringify(updates),
        }),
      delete: (id) => request<void>(`/connections/${id}`, { method: "DELETE" }),
      test: (id) => request<{ connected: boolean }>(`/connections/${id}/test`, { method: "POST" }),
      testInput: (input) =>
        request<{ connected: boolean }>("/connections/test", {
          method: "POST",
          body: JSON.stringify(input),
        }),
    },

    keychain: {
      list: () => request<SSHKey[]>("/keychain"),
    },

    tunnels: {
      list: (connectionId) =>
        request<TunnelInfo[]>(connectionId ? `/tunnel/${encodeURIComponent(connectionId)}` : "/tunnel"),
      create: (connectionId, input) =>
        request<TunnelInfo>(`/tunnel/${encodeURIComponent(connectionId)}`, {
          method: "POST",
          body: JSON.stringify(input),
        }),
      stop: (id) => request<void>(`/tunnel/by-id/${encodeURIComponent(id)}`, { method: "DELETE" }),
      remotePorts: (connectionId) =>
        request<RemotePort[]>(`/tunnel/${encodeURIComponent(connectionId)}/remote-ports`),
    },

    storage: (() => {
      const q = encodeURIComponent;
      const explore = (id: string) => `/storage/${q(id)}/explore`;
      return {
        list: () => request<StorageCredential[]>("/storage"),
        create: (input) =>
          request<StorageCredential>("/storage", { method: "POST", body: JSON.stringify(input) }),
        delete: (id) => request<void>(`/storage/${q(id)}`, { method: "DELETE" }),
        testInput: (input) =>
          request<void>("/storage/test", { method: "POST", body: JSON.stringify(input) }),
        buckets: (id) => request<BucketInfo[]>(`${explore(id)}/buckets`),
        objects: (id, bucket, prefix = "", token = "") =>
          request<BucketObjectListing>(
            `${explore(id)}/objects?bucket=${q(bucket)}&prefix=${q(prefix)}&token=${q(token)}`
          ),
        stats: (id, bucket) => request<BucketStats>(`${explore(id)}/stats?bucket=${q(bucket)}`),
        signedUrl: (id, bucket, key, opts) =>
          request<string>(`${explore(id)}/${opts?.inline ? "view" : "download"}?bucket=${q(bucket)}&key=${q(key)}`),
        upload: (id, bucket, key, body, contentType = "application/octet-stream") => {
          // `key` is what current daemons use. prefix + X-File-Name is the older protocol,
          // still sent so an already-running older daemon stores the file under the right
          // name. (Header values must be ASCII, so non-ASCII names are URI-encoded there.)
          const slash = key.lastIndexOf("/");
          const prefix = key.slice(0, slash + 1);
          const fileName = key.slice(slash + 1);
          const headerName = /^[\x20-\x7e]*$/.test(fileName) ? fileName : encodeURIComponent(fileName);
          return request<void>(`${explore(id)}/upload?bucket=${q(bucket)}&prefix=${q(prefix)}&key=${q(key)}`, {
            method: "POST",
            // Sent as octet-stream so the daemon's JSON body parser never touches the
            // stream; the object's real type travels in X-Content-Type instead.
            headers: {
              "Content-Type": "application/octet-stream",
              "X-Content-Type": contentType,
              "X-File-Name": headerName,
            },
            body: body as BodyInit,
          });
        },
        deleteObject: (id, bucket, key) =>
          request<void>(`${explore(id)}/objects?bucket=${q(bucket)}&key=${q(key)}`, { method: "DELETE" }),
        deleteFolder: (id, bucket, prefix) =>
          request<void>(`${explore(id)}/folder?bucket=${q(bucket)}&prefix=${q(prefix)}`, { method: "DELETE" }),
      };
    })(),

    terminal: {
      async open(connectionId, { cols, rows }) {
        const result = await connectTerminalSocket(wsUrl, { type: "terminal:input", connectionId, cols, rows });
        if ("error" in result) throw new Error(result.error);
        return terminalHandle(connectionId, result);
      },
      async attachToActiveSession(connectionId, sessionId) {
        const result = await connectTerminalSocket(wsUrl, { type: "terminal:attach", connectionId, sessionId });
        if ("error" in result) return null;
        return terminalHandle(connectionId, result);
      },
      listSessions: () => request<{ sessionId: string; connectionId: string }[]>("/terminal/sessions"),
    },

    sftp: {
      list: (connectionId, path) =>
        request<RemoteFile[]>(`/sftp/${connectionId}/list?path=${encodeURIComponent(path)}`),
      readFile: async (connectionId, path) => {
        const data = await request<{ content: string }>(
          `/sftp/${connectionId}/read?path=${encodeURIComponent(path)}`
        );
        return data.content;
      },
      writeFile: (connectionId, path, content) =>
        request<void>(`/sftp/${connectionId}/write`, {
          method: "POST",
          body: JSON.stringify({ path, content }),
        }),
      mkdir: (connectionId, path) =>
        request<void>(`/sftp/${connectionId}/mkdir`, {
          method: "POST",
          body: JSON.stringify({ path }),
        }),
      remove: (connectionId, path, isDir) =>
        request<void>(
          `/sftp/${connectionId}/delete?path=${encodeURIComponent(path)}&isDir=${isDir}`,
          { method: "DELETE" }
        ),
      rename: (connectionId, oldPath, newPath) =>
        request<void>(`/sftp/${connectionId}/rename`, {
          method: "POST",
          body: JSON.stringify({ oldPath, newPath }),
        }),
    },

    stats: {
      get: (connectionId) => request<ServerStats>(`/stats/${connectionId}`),
      systemInfo: (connectionId) => request<ServerSystemInfo>(`/stats/${connectionId}/system-info`),
      processes: (connectionId) => request<ProcessInfo[]>(`/stats/${connectionId}/processes`),
      network: (connectionId) => request<NetworkStats>(`/stats/${connectionId}/network`),
    },

    ssh: {
      exec: (connectionId, command) =>
        request<ExecResult>(`/ssh/${connectionId}/exec`, {
          method: "POST",
          body: JSON.stringify({ command }),
        }),
    },
  };
}
