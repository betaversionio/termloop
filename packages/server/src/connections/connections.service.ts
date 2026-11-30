import { Injectable, Inject } from "@nestjs/common";
import { v4 as uuid } from "uuid";
import type { ServerConnection, ServerConnectionInput } from "@termloop/shared";
import { StoreService } from "../store/store.service.js";
import { SshService } from "../ssh/ssh.service.js";

const SECRETS = ["password", "privateKey", "passphrase"] as const;
const FLAGS = ["hasPassword", "hasPrivateKey", "hasPassphrase"] as const;

/**
 * A connection safe to send to a client: credentials removed (they never leave the daemon),
 * with flags saying which ones are saved.
 */
export function withoutSecrets(c: ServerConnection): ServerConnection {
  return {
    ...c,
    password: undefined,
    privateKey: undefined,
    passphrase: undefined,
    hasPassword: !!c.password,
    hasPrivateKey: !!c.privateKey,
    hasPassphrase: !!c.passphrase,
  };
}

/** Drops the response-only flags, and blank secrets (= "keep the saved one"), from client input. */
function cleanInput<T extends Partial<ServerConnection>>(input: T): T {
  const out = { ...input };
  for (const f of FLAGS) delete out[f];
  for (const k of SECRETS) if (!out[k]) delete out[k];
  return out;
}

@Injectable()
export class ConnectionsService {
  constructor(
    @Inject(StoreService) private readonly store: StoreService,
    @Inject(SshService) private readonly ssh: SshService
  ) {}

  list(): ServerConnection[] {
    return this.store.servers.findAll().map(withoutSecrets);
  }

  get(id: string): ServerConnection | undefined {
    return this.store.servers.findById(id);
  }

  create(input: ServerConnectionInput): ServerConnection {
    const now = new Date().toISOString();
    const connection: ServerConnection = {
      ...cleanInput(input),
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
    // A blank or missing secret means "unchanged" — the client never has it to send back.
    const { id: _id, createdAt: _c, updatedAt: _u, ...rest } = cleanInput(updates);
    return this.store.servers.update(id, rest);
  }

  /** Copies a connection, secrets included, without them ever reaching the client. */
  duplicate(id: string, name?: string): ServerConnection | null {
    const source = this.store.servers.findById(id);
    if (!source) return null;
    const { id: _id, createdAt: _c, updatedAt: _u, systemInfo: _s, ...rest } = source;
    return this.create({ ...rest, name: name?.trim() || `${source.name} (copy)` });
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

  /**
   * Tests unsaved settings. Pass `id` when testing edits to a saved connection: secrets left
   * blank are then taken from the saved one.
   */
  async testDirect(
    input: ServerConnectionInput & { id?: string }
  ): Promise<{ connected: boolean } | { error: string }> {
    const { id, ...fields } = input;
    const saved = id ? this.store.servers.findById(id) : undefined;
    const tempConnection: ServerConnection = {
      ...(saved ? { password: saved.password, privateKey: saved.privateKey, passphrase: saved.passphrase } : {}),
      ...cleanInput(fields),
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
