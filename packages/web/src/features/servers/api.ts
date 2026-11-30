import type {
  ApiResponse,
  ServerConnection,
  ServerConnectionInput,
} from "@termloop/shared";
import { request } from "@/lib/api";

export const connectionsApi = {
  list: () => request<ServerConnection[]>("/connections"),
  get: (id: string) => request<ServerConnection>(`/connections/${id}`),
  create: (data: ServerConnectionInput) =>
    request<ServerConnection>("/connections", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  update: (id: string, data: Partial<ServerConnection>) =>
    request<ServerConnection>(`/connections/${id}`, {
      method: "PUT",
      body: JSON.stringify(data),
    }),
  delete: (id: string) =>
    request(`/connections/${id}`, { method: "DELETE" }),
  /** Opens (or reuses) the server's shared SSH session without closing it. */
  connect: (id: string) =>
    request<{ connected: true }>(`/connections/${id}/connect`, { method: "POST" }),
  test: (id: string) =>
    request(`/connections/${id}/test`, { method: "POST" }),
  /** Copies a connection server-side (secrets included — they never reach the browser). */
  duplicate: (id: string, name?: string) =>
    request<ServerConnection>(`/connections/${id}/duplicate`, {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  /** Pass `id` when testing edits to a saved connection so blank secrets use the saved ones. */
  testDirect: (data: ServerConnectionInput & { id?: string }) =>
    request("/connections/test", {
      method: "POST",
      body: JSON.stringify(data),
    }),
};
