import { NextResponse } from "next/server";

import {
  appendSetCookieHeaders,
  clearAccessTokenCookieOnResponse,
  getSetCookieHeaders,
} from "@/lib/auth-cookies";
import { resolveApiUrl } from "@/lib/env";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let upstream: Response;
  try {
    const cookie = request.headers.get("cookie");
    upstream = await fetch(resolveApiUrl("/api/auth/logout"), {
      method: "POST",
      headers: cookie ? { Accept: "application/json", Cookie: cookie } : { Accept: "application/json" },
      cache: "no-store",
    });
  } catch {
    const response = NextResponse.json({ error: { message: "gagal terhubung ke server autentikasi" } }, { status: 502 });
    clearAccessTokenCookieOnResponse(response);
    return response;
  }

  const response = new NextResponse(null, { status: upstream.status });
  appendSetCookieHeaders(response, getSetCookieHeaders(upstream));
  clearAccessTokenCookieOnResponse(response);
  return response;
}
