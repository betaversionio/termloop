import type { RemotePort, TunnelInfo, TunnelInput } from "@termloop/shared";
import { request } from "@/lib/api";

export const tunnelApi = {
  /** Reuses an existing tunnel to the same target when no local port is asked for (used by the Browser app). */
  create: (connectionId: string, remoteHost: string, remotePort: number) =>
    request<TunnelInfo>(`/tunnel/${connectionId}`, {
      method: "POST",
      body: JSON.stringify({ remoteHost, remotePort }),
    }),
  /** Create with full options: a specific local port and/or bind address. */
  start: (connectionId: string, input: TunnelInput) =>
    request<TunnelInfo>(`/tunnel/${connectionId}`, {
      method: "POST",
      body: JSON.stringify(input),
    }),
  /** One server's tunnels, or every tunnel when connectionId is omitted. */
  list: (connectionId?: string) =>
    request<TunnelInfo[]>(connectionId ? `/tunnel/${connectionId}` : "/tunnel"),
  stop: (id: string) => request(`/tunnel/by-id/${id}`, { method: "DELETE" }),
  remotePorts: (connectionId: string) =>
    request<RemotePort[]>(`/tunnel/${connectionId}/remote-ports`),
};
