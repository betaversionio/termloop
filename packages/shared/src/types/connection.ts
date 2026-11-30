import type { ServerSystemInfo } from "./system-info.js";

export interface ServerConnection {
  id: string;
  name: string;
  host: string;
  port: number;
  username: string;
  authMethod: "password" | "key";
  password?: string;
  privateKey?: string;
  passphrase?: string;
  keychainKeyId?: string;
  color?: string;
  tags?: string[];
  systemInfo?: ServerSystemInfo;
  createdAt: string;
  updatedAt: string;
  /**
   * Set on connections the API returns: secrets never leave the daemon, so these say
   * which ones are saved (e.g. to show "leave empty to keep the current password").
   */
  hasPassword?: boolean;
  hasPrivateKey?: boolean;
  hasPassphrase?: boolean;
}

export type ServerConnectionInput = Omit<
  ServerConnection,
  "id" | "createdAt" | "updatedAt" | "hasPassword" | "hasPrivateKey" | "hasPassphrase"
>;

export interface ConnectionStatus {
  id: string;
  connected: boolean;
  error?: string;
}
