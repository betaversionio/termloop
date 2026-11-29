import { Injectable, Inject } from "@nestjs/common";
import { v4 as uuid } from "uuid";
import type { ServerConnection, ServerConnectionInput } from "@termloop/shared";
import { StoreService } from "../store/store.service.js";
import { SshService } from "../ssh/ssh.service.js";

@Injectable()
export class ConnectionsService {
  constructor(
    @Inject(StoreService) private readonly store: StoreService,
    @Inject(SshService) private readonly ssh: SshService
  ) {}

  list(): ServerConnection[] {
    return this.store.servers.findAll().map((c) => ({
      ...c,
      password: undefined,
      privateKey: undefined,
      passphrase: undefined,
    }));
  }

  get(id: string): ServerConnection | undefined {
    return this.store.servers.findById(id);
  }

  create(input: ServerConnectionInput): ServerConnection {
    const now = new Date().toISOString();
    const connection: ServerConnection = {
      ...input,
      id: uuid(),
      createdAt: now,
      updatedAt: now,
    };
    this.store.servers.insert(connection);
    return connection;
  }

  update(
    id: string,
    updates: Partial<ServerConnection>,
  ): ServerConnection | null {
    return this.store.servers.update(id, updates);
  }

  delete(id: string): boolean {
    this.ssh.forceDisconnect(id);
    return this.store.servers.delete(id);
  }

  async test(
    id: string,
  ): Promise<{ connected: boolean } | { error: string }> {
    const connection = this.store.servers.findById(id);
    if (!connection) return { error: 'Connection not found' };

    try {
      const client = await this.ssh.createSSHConnection(connection);
      client.end();
      return { connected: true };
    } catch (err: unknown) {
      const error = err instanceof Error ? err.message : 'Connection failed';
      return { error };
    }
  }

  /**
   * Opens (or reuses) the shared SSH client for this server and leaves it open, so the
   * terminal, files and stats that follow don't each pay for a handshake. Unlike `test`,
   * it never ends the client: that would drop sessions already using it.
   */
  async connect(id: string): Promise<{ connected: true } | { error: string }> {
    const connection = this.store.servers.findById(id);
    if (!connection) return { error: 'Connection not found' };
    try {
      await this.ssh.createSSHConnection(connection);
      return { connected: true };
    } catch (err: unknown) {
      return { error: err instanceof Error ? err.message : 'Connection failed' };
    }
  }

  async testDirect(input: ServerConnectionInput): Promise<{ connected: boolean } | { error: string }> {
    const tempConnection: ServerConnection = {
      ...input,
      id: `test-${Date.now()}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      const client = await this.ssh.createSSHConnection(tempConnection);
      client.end();
      this.ssh.forceDisconnect(tempConnection.id);
      return { connected: true };
    } catch (err: unknown) {
      this.ssh.forceDisconnect(tempConnection.id);
      const error = err instanceof Error ? err.message : "Connection failed";
      return { error };
    }
  }
}
