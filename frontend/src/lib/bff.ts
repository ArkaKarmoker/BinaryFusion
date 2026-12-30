import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";

export const ACCESS_COOKIE = "bf_access";
export const REFRESH_COOKIE = "bf_refresh";

export function getBackendBaseUrl(): string {
  return (process.env.BACKEND_API_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");
}

export function getForwardedIpHeader(req: NextRequest): Record<string, string> {
  const xff = req.headers.get("x-forwarded-for");
  if (xff) {
    const first = xff.split(",")[0].trim();
    if (first && first.length <= 64) {
      return { "X-Forwarded-For": first };
    }
  }
  const realIp = req.headers.get("x-real-ip")?.trim();
  if (realIp && realIp.length <= 64) {
    return { "X-Forwarded-For": realIp };
  }
  return {};
}

export function isHttpsRequest(req?: NextRequest): boolean {
  if (!req) return process.env.NODE_ENV === "production";
  const forwardedProto = req.headers.get("x-forwarded-proto");
  if (forwardedProto) return forwardedProto.split(",")[0].trim() === "https";
  return req.nextUrl.protocol === "https:";
}

export function applyAuthCookies(
  response: NextResponse,
  access: string,
  refresh?: string,
  req?: NextRequest
) {
  const secure = isHttpsRequest(req);
  response.cookies.set(ACCESS_COOKIE, access, {
    httpOnly: true,
    secure,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 35,
  });
  if (refresh) {
    response.cookies.set(REFRESH_COOKIE, refresh, {
      httpOnly: true,
      secure,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  }
}

export function clearAuthCookies(response: NextResponse) {
  response.cookies.delete(ACCESS_COOKIE);
  response.cookies.delete(REFRESH_COOKIE);
}

export async function refreshAccessToken(): Promise<{
  access: string;
  refresh?: string;
} | null> {
  const cookieStore = await cookies();
  const refresh = cookieStore.get(REFRESH_COOKIE)?.value;
  if (!refresh) return null;

  try {
    const resp = await fetch(`${getBackendBaseUrl()}/api/v1/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
      cache: "no-store",
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    if (!data?.access) return null;
    return { access: data.access, refresh: data.refresh };
  } catch {
    return null;
  }
}
