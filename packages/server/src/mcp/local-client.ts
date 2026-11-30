import type { TermLoopClient, TerminalHandle } from "@termloop/client";
import { ConnectionsService, withoutSecrets } from "../connections/connections.service.js";
import { TerminalService } from "../terminal/terminal.service.js";
import { SftpService } from "../sftp/sftp.service.js";
import { StatsService } from "../stats/stats.service.js";
import { KeychainService } from "../keychain/keychain.service.js";
import { StorageService } from "../storage/storage.service.js";
import { TunnelService } from "../tunnel/tunnel.service.js";
import { StorageClientService } from "../storage/storage-client.service.js";
import { SshService } from "../ssh/ssh.service.js";

/** Wraps an already-open channel; `owns` controls whether close() actually tears it down. */
function wrapChannel(terminal: TerminalService, channelId: string, owns: boolean): TerminalHandle {
  return {
    sessionId: channelId,
    write: (data) => terminal.write(channelId, data),
    resize: (c, r) => terminal.resize(channelId, c, r),
    onData: (cb) => terminal.onData(channelId, cb),
    onClose: (cb) => {
      terminal.onClose(channelId, cb);
    },
    close: () => {
      if (owns) terminal.close(channelId);
    },
  };
}

/**
 * Implements the same TermLoopClient interface the real HTTP client does, but calls the
 * daemon's own services directly — no loopback HTTP request to itself.
 */
export function createLocalClient(services: {
  connections: ConnectionsService;
  terminal: TerminalService;
  sftp: SftpService;
  stats: StatsService;
  keychain: KeychainService;
  storage: StorageService;
  storageClient: StorageClientService;
  tunnels: TunnelService;
  ssh: SshService;
}): TermLoopClient {
  const { connections, terminal, sftp, stats, keychain, storage, storageClient, tunnels, ssh } = services;

  return {
    connections: {
      async list() {
        return connections.list();
      },
      async get(id) {
        const connection = connections.get(id);
        if (!connection) throw new Error("Connection not found");
        return withoutSecrets(connection);
      },
      async create(input) {
        return withoutSecrets(connections.create(input));
      },
      async update(id, updates) {
        const updated = connections.update(id, updates);
        if (!updated) throw new Error("Connection not found");
        return withoutSecrets(updated);
      },
      async delete(id) {
        const deleted = connections.delete(id);
        if (!deleted) throw new Error("Connection not found");
      },
      async test(id) {
        const result = await connections.test(id);
        if ("error" in result) throw new Error(result.error);
        return result;
      },
      async testInput(input) {
        const result = await connections.testDirect(input);
        if ("error" in result) throw new Error(result.error);
        return result;
      },
    },

    keychain: {
      async list() {
        return keychain.list();
      },
    },

    tunnels: {
      list: async (connectionId) => tunnels.list(connectionId),
      create: (connectionId, input) =>
        tunnels.create(connectionId, input.remoteHost, input.remotePort, {
          localPort: input.localPort,
          bindHost: input.bindHost,
        }),
      async stop(id) {
        if (!tunnels.destroy(id)) throw new Error("Tunnel not found");
      },
      remotePorts: (connectionId) => tunnels.remotePorts(connectionId),
    },

    storage: {
      async list() {
        return storage.list();
      },
      async create(input) {
        return storage.create(input);
      },
      async delete(id) {
        if (!storage.delete(id)) throw new Error("Storage credential not found");
      },
      testInput: (input) => storageClient.testDirect(input),
      buckets: (id) => storageClient.listBuckets(id),
      objects: (id, bucket, prefix, token) =>
        storageClient.listObjects(id, bucket, prefix || undefined, token || undefined),
      stats: (id, bucket) => storageClient.getBucketStats(id, bucket),
      signedUrl: (id, bucket, key, opts) =>
        opts?.inline
          ? storageClient.getPresignedViewUrl(id, bucket, key)
          : storageClient.getPresignedDownloadUrl(id, bucket, key),
      upload: (id, bucket, key, body, contentType = "application/octet-stream") =>
        storageClient.uploadObject(id, bucket, key, Buffer.from(body), contentType),
      deleteObject: (id, bucket, key) => storageClient.deleteObject(id, bucket, key),
      deleteFolder: (id, bucket, prefix) => storageClient.deleteFolder(id, bucket, prefix),
    },

    terminal: {
      async open(connectionId, { cols, rows }) {
        const { channelId } = await terminal.openShell(connectionId, { cols, rows });
        return wrapChannel(terminal, channelId, true);
      },
      async attachToActiveSession(connectionId, sessionId) {
        const candidates = terminal.findChannelIds(connectionId);
        const channelId = sessionId ? candidates.find((id) => id === sessionId) : candidates[0];
        if (!channelId) return null;
        return wrapChannel(terminal, channelId, false);
      },
      async listSessions() {
        return terminal.listAll();
      },
    },

    sftp: {
      list: (connectionId, path) => sftp.listDirectory(connectionId, path),
      readFile: (connectionId, path) => sftp.readFile(connectionId, path),
      writeFile: (connectionId, path, content) => sftp.writeFile(connectionId, path, content),
      mkdir: (connectionId, path) => sftp.mkdir(connectionId, path),
      remove: (connectionId, path, isDir) => sftp.deleteFile(connectionId, path, isDir),
      rename: (connectionId, oldPath, newPath) => sftp.rename(connectionId, oldPath, newPath),
    },

    stats: {
      get: (connectionId) => stats.getStats(connectionId),
      systemInfo: (connectionId) => stats.getSystemInfo(connectionId, false),
      processes: (connectionId) => stats.getProcesses(connectionId),
      network: (connectionId) => stats.getNetwork(connectionId),
    },

    ssh: {
      exec: (connectionId, command) => ssh.exec(connectionId, command),
    },
  };
}
