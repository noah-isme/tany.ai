import { NextResponse } from "next/server";

import {
  appendSetCookieHeaders,
  clearAccessTokenCookieOnResponse,
  getSetCookieHeaders,
  setAccessTokenCookieOnResponse,
} from "@/lib/auth-cookies";
import { resolveApiUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let upstream: Response;
  try {
    const cookie = request.headers.get("cookie");
    upstream = await fetch(resolveApiUrl("/api/auth/refresh"), {
      method: "POST",
      headers: cookie ? { Accept: "application/json", Cookie: cookie } : { Accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ error: { message: "gagal terhubung ke server autentikasi" } }, { status: 502 });
  }

  const payload = await readPayload(upstream);
  const setCookies = getSetCookieHeaders(upstream);
  const response = NextResponse.json(safeSessionPayload(payload), { status: upstream.status });
  appendSetCookieHeaders(response, setCookies);

  if (upstream.ok && isAccessTokenPayload(payload)) {
    setAccessTokenCookieOnResponse(response, payload.accessToken);
  } else if (!upstream.ok) {
    clearAccessTokenCookieOnResponse(response);
  }

  return response;
}

function safeSessionPayload(payload: unknown): unknown {
  if (!payload || typeof payload !== "object" || !("accessToken" in payload)) {
    return payload;
  }
  const session = payload as { user?: unknown };
  return { user: session.user };
}

async function readPayload(response: Response): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  return contentType.includes("application/json") ? response.json() : null;
}

function isAccessTokenPayload(payload: unknown): payload is { accessToken: string } {
  return Boolean(
    payload &&
      typeof payload === "object" &&
      "accessToken" in payload &&
      typeof (payload as { accessToken?: unknown }).accessToken === "string",
  );
}
