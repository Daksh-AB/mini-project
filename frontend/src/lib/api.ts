export type Identity = {
  username: string;
  role: string;
  must_change: boolean;
  access_token: string;
};

export type RecordItem = Record<string, string | number | boolean | null | undefined>;

export const API_BASE =
  process.env.NODE_ENV === "production"
    ? "/backend"
    : (process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://127.0.0.1:8000");

const SESSION_KEY = "task-app-session";
const GET_CACHE = new Map<string, { data: unknown; ts: number }>();
const GET_INFLIGHT = new Map<string, Promise<unknown>>();
const CACHE_TTL_MS = 30_000;

export function getSavedSession(): Identity | null {
  if (typeof window === "undefined") return null;
  const raw = sessionStorage.getItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Identity;
    if (!parsed.access_token || !parsed.username || !parsed.role) return null;
    return parsed;
  } catch {
    sessionStorage.removeItem(SESSION_KEY);
    return null;
  }
}

export function saveSession(identity: Identity): void {
  if (typeof window === "undefined") return;
  sessionStorage.setItem(SESSION_KEY, JSON.stringify(identity));
}

export function clearSession(): void {
  if (typeof window === "undefined") return;
  sessionStorage.removeItem(SESSION_KEY);
}

export async function apiFetch<T = unknown>(
  path: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();
  const cacheKey = `${token}:${path}`;

  if (method === "GET") {
    const cached = GET_CACHE.get(cacheKey);
    if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
      return cached.data as T;
    }
    const inFlight = GET_INFLIGHT.get(cacheKey);
    if (inFlight) return inFlight as Promise<T>;
  } else {
    GET_CACHE.clear();
  }

  const headers = new Headers(options.headers);
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const request = (async () => {
    const response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      clearSession();
      throw new Error("UNAUTHORIZED");
    }

    if (!response.ok) {
      let detail = `Request failed (${response.status})`;
      try {
        const errBody = await response.json();
        if (errBody?.detail) detail = String(errBody.detail);
      } catch {
        // ignore json parse error
      }
      throw new Error(detail);
    }

    const data = (await response.json()) as T;
    if (method === "GET") GET_CACHE.set(cacheKey, { data, ts: Date.now() });
    return data;
  })();
  if (method === "GET") {
    GET_INFLIGHT.set(cacheKey, request);
    request.finally(() => GET_INFLIGHT.delete(cacheKey)).catch(() => undefined);
  }
  return request;
}
