import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  applyAuthCookies,
  clearAuthCookies,
  getBackendBaseUrl,
  refreshAccessToken,
} from "@/lib/bff";

export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const cookieStore = await cookies();
  let access = cookieStore.get(ACCESS_COOKIE)?.value;
  let newTokens: { access: string; refresh?: string } | null = null;

  if (!access) {
    newTokens = await refreshAccessToken();
    access = newTokens?.access;
  }

  if (!access) {
    return NextResponse.json({ user: null }, { status: 200 });
  }

  try {
    let resp = await fetch(`${getBackendBaseUrl()}/api/v1/accounts/me/`, {
      headers: { Authorization: `Bearer ${access}` },
      cache: "no-store",
    });

    if (resp.status === 401) {
      newTokens = await refreshAccessToken();
      if (!newTokens?.access) {
        const cleared = NextResponse.json({ user: null }, { status: 200 });
        clearAuthCookies(cleared);
        return cleared;
      }
      resp = await fetch(`${getBackendBaseUrl()}/api/v1/accounts/me/`, {
        headers: { Authorization: `Bearer ${newTokens.access}` },
        cache: "no-store",
      });
    }

    if (!resp.ok) {
      return NextResponse.json({ user: null }, { status: 200 });
    }

    const user = await resp.json();
    const res = NextResponse.json({ user }, { status: 200 });
    if (newTokens?.access) {
      applyAuthCookies(res, newTokens.access, newTokens.refresh, req);
    }
    return res;
  } catch {
    return NextResponse.json({ user: null }, { status: 200 });
  }
}
