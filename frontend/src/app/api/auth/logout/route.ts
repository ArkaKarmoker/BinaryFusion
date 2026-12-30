import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  clearAuthCookies,
  getBackendBaseUrl,
  REFRESH_COOKIE,
} from "@/lib/bff";

export const maxDuration = 60;

export async function POST() {
  const cookieStore = await cookies();
  const access = cookieStore.get(ACCESS_COOKIE)?.value;
  const refresh = cookieStore.get(REFRESH_COOKIE)?.value;

  if (access && refresh) {
    try {
      await fetch(`${getBackendBaseUrl()}/api/v1/auth/logout/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${access}`,
        },
        body: JSON.stringify({ refresh }),
        cache: "no-store",
      });
    } catch {
      // Ignore network errors during logout
    }
  }

  const res = NextResponse.json({ detail: "Signed out." }, { status: 200 });
  clearAuthCookies(res);
  return res;
}
