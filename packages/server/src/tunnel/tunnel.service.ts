import { Injectable, Inject } from "@nestjs/common";
import net from "net";
import { randomBytes } from "crypto";
import type { RemotePort, TunnelInfo } from "@termloop/shared";
import { SshService } from "../ssh/ssh.service.js";
import { StoreService } from "../store/store.service.js";

interface Tunnel extends TunnelInfo {
  server: net.Server;
  sockets: Set<net.Socket>;
}

export interface CreateTunnelOptions {
  /** Local port to listen on; 0 / omitted picks a free one. */
  localPort?: number;
  /** Local address to bind (default 127.0.0.1). "0.0.0.0" exposes the tunnel to your network. */
  bindHost?: string;
}

/**
 * Local port forwarding (`ssh -L`): a TCP listener on this machine whose connections are
 * relayed through the SSH connection to remoteHost:remotePort as seen from the server.
 */
@Injectable()
export class TunnelService {
  private tunnels = new Map<string, Tunnel>();

  constructor(
    @Inject(SshService) private readonly ssh: SshService,
    @Inject(StoreService) private readonly store: StoreService
  ) {}

  async create(
    connectionId: string,
    remoteHost: string,
    remotePort: number,
    opts: CreateTunnelOptions = {}
  ): Promise<TunnelInfo> {
    const bindHost = opts.bindHost || "127.0.0.1";
    const wantedPort = opts.localPort || 0;

    for (const t of this.tunnels.values()) {
      const sameTarget = t.connectionId === connectionId && t.remoteHost === remoteHost && t.remotePort === remotePort;
      // No specific port asked for → reuse any tunnel to the same target (what the web UI relies on).
      if (sameTarget && !wantedPort) return this.info(t);
      if (wantedPort && t.localPort === wantedPort && t.bindHost === bindHost) {
        if (sameTarget) return this.info(t);
        throw new Error(
          `Local port ${wantedPort} is already forwarding to ${t.remoteHost}:${t.remotePort} — stop that tunnel first or pick another port.`
        );
      }
    }

    const config = this.store.servers.findById(connectionId);
    if (!config) {
      throw new Error("Connection not found");
    }

    // Fail fast on bad credentials / unreachable host rather than on the first connection.
    await this.ssh.createSSHConnection(config);

    const tunnel = {
      id: randomBytes(4).toString("hex"),
      connectionId,
      connectionName: config.name,
      remoteHost,
      remotePort,
      bindHost,
      localPort: 0,
      createdAt: new Date().toISOString(),
      activeConnections: 0,
      totalConnections: 0,
      bytesIn: 0,
      bytesOut: 0,
      sockets: new Set<net.Socket>(),
    } as Omit<Tunnel, "server"> & { server?: net.Server };

    const server = net.createServer(async (socket) => {
      tunnel.sockets.add(socket);
      tunnel.activeConnections++;
      tunnel.totalConnections++;
      socket.on("close", () => {
        tunnel.sockets.delete(socket);
        tunnel.activeConnections--;
      });
      socket.on("error", () => socket.destroy());

      try {
        // Fresh client reference each time — handles reconnects after the SSH link dropped.
        const client = await this.ssh.createSSHConnection(config);
        client.forwardOut("127.0.0.1", 0, remoteHost, remotePort, (err, channel) => {
          if (err) {
            const reason = err.message.replace(/[:\s]+$/, "");
            tunnel.lastError = `Nothing accepted the connection at ${remoteHost}:${remotePort} on ${config.name} (${reason})`;
            socket.destroy();
            return;
          }
          tunnel.lastError = undefined;
          socket.on("data", (d: Buffer) => (tunnel.bytesOut += d.length));
          channel.on("data", (d: Buffer) => (tunnel.bytesIn += d.length));
          socket.pipe(channel).pipe(socket);
          socket.on("close", () => channel.close());
          channel.on("error", () => socket.destroy());
          channel.on("close", () => socket.destroy());
        });
      } catch (err) {
        tunnel.lastError = `SSH connection to ${config.name} failed: ${err instanceof Error ? err.message : err}`;
        socket.destroy();
      }
    });

    tunnel.localPort = await new Promise<number>((resolve, reject) => {
      server.once("error", (err: NodeJS.ErrnoException) => {
        reject(
          err.code === "EADDRINUSE"
            ? new Error(`Local port ${wantedPort} is already in use on ${bindHost}.`)
            : err.code === "EACCES"
              ? new Error(`Not allowed to listen on port ${wantedPort} (ports below 1024 need root).`)
              : err
        );
      });
      server.listen(wantedPort, bindHost, () => {
        const addr = server.address();
        if (addr && typeof addr !== "string") resolve(addr.port);
        else reject(new Error("Failed to bind port"));
      });
    });

    tunnel.server = server;
    this.tunnels.set(tunnel.id, tunnel as Tunnel);
    return this.info(tunnel as Tunnel);
  }

  /** Tunnels for one connection, or every tunnel when connectionId is omitted. */
  list(connectionId?: string): TunnelInfo[] {
    return [...this.tunnels.values()]
      .filter((t) => !connectionId || t.connectionId === connectionId)
      .map((t) => this.info(t));
  }

  get(id: string): TunnelInfo | undefined {
    const t = this.tunnels.get(id);
    return t && this.info(t);
  }

  /** Stops a tunnel and drops its open connections. Returns false if no such tunnel. */
  destroy(id: string): boolean {
    const tunnel = this.tunnels.get(id);
    if (!tunnel) return false;
    tunnel.server.close();
    for (const s of tunnel.sockets) s.destroy();
    this.tunnels.delete(id);
    return true;
  }

  /** Legacy lookup used by the web UI's DELETE, which identifies a tunnel by its target. */
  destroyByTarget(connectionId: string, remoteHost: string, remotePort: number): void {
    for (const t of this.tunnels.values()) {
      if (t.connectionId === connectionId && t.remoteHost === remoteHost && t.remotePort === remotePort) {
        this.destroy(t.id);
      }
    }
  }

  destroyAll(connectionId: string) {
    for (const t of [...this.tunnels.values()]) {
      if (t.connectionId === connectionId) this.destroy(t.id);
    }
  }

  /** TCP ports listening on the remote server, with the owning process when the OS tells us. */
  async remotePorts(connectionId: string): Promise<RemotePort[]> {
    // ss is on nearly every modern Linux; netstat covers macOS/BSD/older systems.
    const { stdout } = await this.ssh.exec(
      connectionId,
      "ss -tlnpH 2>/dev/null || ss -tln 2>/dev/null | tail -n +2 || netstat -an -p tcp 2>/dev/null | grep -i listen || netstat -tln 2>/dev/null"
    );
    const seen = new Map<number, RemotePort>();
    for (const line of stdout.split("\n")) {
      if (!line.trim()) continue;
      // Find "addr:port" or "addr.port" (BSD netstat) tokens; the first one is the local address.
      const tokens = line.trim().split(/\s+/);
      const local = tokens.find((tok) => /[:.](\d+)$/.test(tok) && !/^\d+$/.test(tok));
      if (!local) continue;
      const m = local.match(/^(.*)[:.](\d+)$/);
      if (!m) continue;
      const port = parseInt(m[2]);
      const address = m[1].replace(/^\[|\]$/g, "").replace(/%.*$/, "") || "*";
      const process = line.match(/users:\(\("([^"]+)"/)?.[1];
      const existing = seen.get(port);
      if (!existing) seen.set(port, { port, address, process });
      else if (!existing.process && process) existing.process = process;
    }
    return [...seen.values()].sort((a, b) => a.port - b.port);
  }

  private info(t: Omit<Tunnel, "server"> | Tunnel): TunnelInfo {
    const { server: _s, sockets: _k, ...rest } = t as Tunnel;
    return { ...rest };
  }
}
