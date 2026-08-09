import { resolveApiUrl } from "./env";

export type ApiRequestInit = {
  method?: string;
  body?: unknown;
  token?: string | null;
  headers?: HeadersInit;
  withAuth?: boolean;
  cache?: RequestCache;
};

export type ApiErrorBody = {
  code?: string;
  message?: string;
  details?: unknown;
};

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(message: string, status: number, body?: ApiErrorBody) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = body?.code;
    this.details = body?.details;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

export async function apiFetch<T = unknown>(path: string, init: ApiRequestInit = {}): Promise<T> {
  const {
    method = "GET",
    body,
    token,
    headers,
    withAuth = true,
    cache = "no-store",
  } = init;

  const requestHeaders = new Headers(headers ?? {});
  requestHeaders.set("Accept", "application/json");

  let requestBody: BodyInit | undefined;
  if (body !== undefined) {
    if (body instanceof FormData || body instanceof URLSearchParams) {
      requestBody = body;
    } else {
      requestBody = JSON.stringify(body);
      if (!requestHeaders.has("Content-Type")) {
        requestHeaders.set("Content-Type", "application/json");
      }
    }
  }

  const canRefresh = withAuth && token === undefined && typeof window === "undefined";
  let refreshServerToken: (() => Promise<string | null>) | null = null;
  let bearer = await resolveAuthToken(token, withAuth);

  if (canRefresh) {
    const serverAuth = await import("./api-client-server");
    refreshServerToken = serverAuth.refreshServerAuthToken;
    if (bearer && (await serverAuth.accessTokenNeedsRefresh(bearer))) {
      bearer = (await refreshServerToken()) ?? bearer;
    }
  }

  const send = async (authToken: string | null): Promise<Response> => {
    const requestHeadersWithAuth = new Headers(requestHeaders);
    if (authToken) {
      requestHeadersWithAuth.set("Authorization", `Bearer ${authToken}`);
    } else {
      requestHeadersWithAuth.delete("Authorization");
    }

    return fetch(resolveApiUrl(path), {
      method,
      headers: requestHeadersWithAuth,
      body: requestBody,
      cache,
    });
  };

  let response = await send(bearer);
  if (response.status === 401 && refreshServerToken) {
    const refreshed = await refreshServerToken();
    if (refreshed && refreshed !== bearer) {
      bearer = refreshed;
      response = await send(bearer);
    }
  }

  const contentType = response.headers.get("content-type") ?? "";
  const isJson = contentType.includes("application/json");
  const payload = isJson ? await response.json() : await response.text();

  if (!response.ok) {
    if (isJson && payload && typeof payload === "object" && "error" in payload) {
      const body = (payload as { error: ApiErrorBody }).error;
      throw new ApiError(body.message ?? "request failed", response.status, body);
    }
    const message = typeof payload === "string" && payload ? payload : "request failed";
    throw new ApiError(message, response.status);
  }

  return payload as T;
}

async function resolveAuthToken(
  token: string | null | undefined,
  withAuth: boolean,
): Promise<string | null> {
  if (token !== undefined) {
    return token;
  }
  if (!withAuth) {
    return null;
  }
  if (typeof window !== "undefined") {
    return null;
  }
  const { resolveServerAuthToken } = await import("./api-client-server");
  return resolveServerAuthToken();
}
