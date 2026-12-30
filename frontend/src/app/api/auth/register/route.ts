import { NextRequest, NextResponse } from "next/server";
import { applyAuthCookies, getBackendBaseUrl, getForwardedIpHeader } from "@/lib/bff";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const resp = await fetch(`${getBackendBaseUrl()}/api/v1/auth/register/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...getForwardedIpHeader(req) },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const data = await resp.json().catch(() => ({ detail: "Invalid backend response" }));
    if (!resp.ok) {
      return NextResponse.json(data, { status: resp.status });
    }

    const res = NextResponse.json({ user: data.user }, { status: 201 });
    applyAuthCookies(res, data.access, data.refresh, req);
    return res;
  } catch {
    return NextResponse.json(
      { detail: "Unable to reach registration server." },
      { status: 503 }
    );
  }
}
