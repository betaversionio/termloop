/** An active local port forward (`ssh -L` style) hosted by the daemon. */
export interface TunnelInfo {
  id: string;
  connectionId: string;
  connectionName: string;
  /** Host to reach, as resolved from the SSH server (often "localhost"). */
  remoteHost: string;
  remotePort: number;
  /** Local address the listener is bound to — 127.0.0.1 unless explicitly exposed. */
  bindHost: string;
  localPort: number;
  createdAt: string;
  activeConnections: number;
  totalConnections: number;
  /** Bytes received from the remote side. */
  bytesIn: number;
  /** Bytes sent to the remote side. */
  bytesOut: number;
  /** Most recent forwarding failure (e.g. nothing listening on the remote port), cleared on success. */
  lastError?: string;
}

export interface TunnelInput {
  remoteHost: string;
  remotePort: number;
  localPort?: number;
  bindHost?: string;
}

/** A TCP port listening on a remote server. */
export interface RemotePort {
  port: number;
  /** Listen address ("127.0.0.1", "0.0.0.0", "::", "*"...). */
  address: string;
  /** Owning process name, when the server reports it. */
  process?: string;
}
