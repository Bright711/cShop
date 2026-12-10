const configuredBase = import.meta.env.VITE_API_BASE_URL?.trim();
const API_BASE_URL = (configuredBase || "http://localhost:8000/api").replace(/\/+$/, "");

let accessToken: string | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export class ApiError extends Error {
  status: number;
  details: unknown;

  constructor(message: string, status: number, details: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export function setAccessToken(token: string | null) {
  accessToken = token;
}

function errorMessage(details: unknown, fallback: string) {
  if (typeof details === "string") return details;
  if (details && typeof details === "object") {
    const record = details as Record<string, unknown>;
    if (typeof record.detail === "string") return record.detail;
    const first = Object.values(record)[0];
    if (typeof first === "string") return first;
    if (Array.isArray(first) && typeof first[0] === "string") return first[0];
  }
  return fallback;
}

async function decodeResponse(response: Response) {
  if (response.status === 204) return undefined;
  const contentType = response.headers.get("content-type") || "";
  if (contentType.includes("application/json")) return response.json();
  return response.text();
}

export async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) return refreshInFlight;
  refreshInFlight = (async () => {
    let response: Response;
    try {
      response = await fetch(`${API_BASE_URL}/auth/token/refresh/`, {
        method: "POST",
        credentials: "include",
        headers: { Accept: "application/json" },
      });
    } catch (error) {
      if (error instanceof TypeError) {
        throw new ApiError(
          `Unable to reach the API at ${API_BASE_URL}. Check that the backend is running and allows requests from this site.`,
          0,
          error,
        );
      }
      throw error;
    }
    if (!response.ok) {
      accessToken = null;
      return null;
    }
    const data = (await decodeResponse(response)) as { access?: string };
    accessToken = data.access || null;
    return accessToken;
  })();
  try {
    return await refreshInFlight;
  } finally {
    refreshInFlight = null;
  }
}

type RequestOptions = Omit<RequestInit, "body"> & {
  body?: unknown;
  retryAuth?: boolean;
};

async function send<T>(path: string, options: RequestOptions = {}, retry = true): Promise<T> {
  const { body, headers: requestHeaders, retryAuth: _retryAuth, ...init } = options;
  const headers = new Headers(requestHeaders);
  headers.set("Accept", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  if (body !== undefined && !(body instanceof FormData)) headers.set("Content-Type", "application/json");
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      credentials: "include",
      body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
    });
  } catch (error) {
    if (error instanceof TypeError) {
      throw new ApiError(
        `Unable to reach the API at ${API_BASE_URL}. Check that the backend is running and allows requests from this site.`,
        0,
        error,
      );
    }
    throw error;
  }
  const isPublicAuthRequest = path.startsWith("/auth/login/")
    || path.startsWith("/auth/register/")
    || path.startsWith("/auth/token/refresh/")
    || path.startsWith("/auth/password/");
  if (response.status === 401 && retry && !isPublicAuthRequest) {
    const newToken = await refreshAccessToken();
    if (newToken) return send<T>(path, options, false);
  }
  const data = await decodeResponse(response);
  if (!response.ok) {
    throw new ApiError(errorMessage(data, `Request failed (${response.status}).`), response.status, data);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => send<T>(path),
  post: <T>(path: string, body?: unknown, headers?: HeadersInit) =>
    send<T>(path, { method: "POST", body, headers }),
  patch: <T>(path: string, body?: unknown) => send<T>(path, { method: "PATCH", body }),
  put: <T>(path: string, body?: unknown) => send<T>(path, { method: "PUT", body }),
  delete: <T>(path: string) => send<T>(path, { method: "DELETE" }),
  upload: <T>(path: string, body: FormData, method: "POST" | "PATCH" = "POST") =>
    send<T>(path, { method, body }),
};

export async function getAllPages<T>(path: string): Promise<T[]> {
  const [endpoint, initialQuery] = path.split("?", 2);
  let query = new URLSearchParams(initialQuery || "");
  const records: T[] = [];

  while (true) {
    const suffix = query.toString();
    const page = await api.get<{ results: T[]; next: string | null } | T[]>(
      suffix ? `${endpoint}?${suffix}` : endpoint,
    );
    if (Array.isArray(page)) return page;
    records.push(...page.results);
    if (!page.next) return records;
    query = new URL(page.next, API_BASE_URL).searchParams;
  }
}

export const apiBaseUrl = API_BASE_URL;
