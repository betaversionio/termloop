import type { ApiResponse } from "@termloop/shared";

export const BASE = "/api";

export async function request<T>(
  path: string,
  options?: RequestInit
): Promise<ApiResponse<T>> {
  // Relative: works at whatever address TermLoop is opened on (and through Vite's dev proxy).
  const res = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  // Exposed TermLoop and the access cookie is missing or wrong: go sign in.
  if (res.status === 401) {
    window.location.href = "/login";
  }
  return res.json();
}
