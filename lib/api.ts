// Browser-side client for the Discover API. Types are shared with the server.
import type { Direction, Match, PublicProfile, SwipeResult } from "./discover";

export type { Direction, Match, PublicProfile, SwipeResult };

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { cache: "no-store", ...init });
  const body = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, body?.error?.code ?? "HTTP_ERROR", body?.error?.message ?? res.statusText);
  }
  return body as T;
}

export const api = {
  feed: () => request<{ profiles: PublicProfile[] }>("/feed").then((r) => r.profiles),
  matches: () => request<{ matches: Match[] }>("/matches").then((r) => r.matches),
  swipe: (profileId: string, direction: Direction) =>
    request<SwipeResult>("/swipe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ profileId, direction }),
    }),
  reset: () => request<{ ok: true }>("/reset", { method: "POST" }),
};
