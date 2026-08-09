"use server";

import { logoutRequest } from "@/lib/auth-api";
import { applySetCookieHeaders } from "@/lib/auth-cookies";
import { clearAccessTokenCookie } from "@/lib/auth";

export type LogoutResult = { success: true } | { success: false; error: string };

export async function logoutAction(): Promise<LogoutResult> {
  try {
    const response = await logoutRequest();
    await applySetCookieHeaders(response.setCookies);
  } catch {
    await clearAccessTokenCookie();
    return { success: false, error: "Gagal logout dari server." };
  }
  await clearAccessTokenCookie();
  return { success: true };
}
