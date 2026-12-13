import { supabase } from "./supabase";
import { todayBounds } from "./dates";
import type { ApiKeyInfo, Followup, FollowupInput, Stats } from "./types";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** fetch wrapper: attaches the user's Supabase session token and unwraps { data } / { error }. */
async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const res = await fetch(path, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });
  if (res.status === 204) return undefined as T;
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, body?.error?.message ?? `Request failed (${res.status})`);
  return body.data as T;
}

export interface ListParams {
  status?: string;
  due?: string;
  search?: string;
}

export const api = {
  list(params: ListParams) {
    const qs = new URLSearchParams({ ...todayBounds() });
    for (const [k, v] of Object.entries(params)) if (v) qs.set(k, v);
    return call<Followup[]>(`/api/followups?${qs}`);
  },
  stats() {
    return call<Stats>(`/api/followups/stats?${new URLSearchParams(todayBounds())}`);
  },
  get: (id: string) => call<Followup>(`/api/followups/${id}`),
  create: (input: FollowupInput) => call<Followup>("/api/followups", { method: "POST", body: JSON.stringify(input) }),
  update: (id: string, patch: Partial<FollowupInput>) =>
    call<Followup>(`/api/followups/${id}`, { method: "PATCH", body: JSON.stringify(patch) }),
  remove: (id: string) => call<void>(`/api/followups/${id}`, { method: "DELETE" }),
  getApiKey: () => call<ApiKeyInfo>("/api/api-key"),
  rotateApiKey: () => call<ApiKeyInfo>("/api/api-key", { method: "POST" }),
};
