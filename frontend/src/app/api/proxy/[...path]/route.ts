import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import {
  ACCESS_COOKIE,
  applyAuthCookies,
  clearAuthCookies,
  getBackendBaseUrl,
  getForwardedIpHeader,
  refreshAccessToken,
} from "@/lib/bff";

export const maxDuration = 60;

async function proxyRequest(
  req: NextRequest,
  context: { params: Promise<{ path: string[] }> }
) {
  const { path } = await context.params;
  if (
    path.length === 0 ||
    path.some((seg) => !seg || seg === "." || seg === ".." || !/^[a-zA-Z0-9._-]+$/.test(seg))
  ) {
    return NextResponse.json({ detail: "Invalid API path." }, { status: 400 });
  }
  const joinedPath = path.join("/");
  if (joinedPath.includes("internal/cron")) {
    return NextResponse.json({ detail: "Forbidden endpoint." }, { status: 403 });
  }
  // Preserve trailing slash expected by Django REST Framework
  const trailingSlash = req.nextUrl.pathname.endsWith("/") ? "/" : "/";
  const query = req.nextUrl.search || "";
  const targetUrl = `${getBackendBaseUrl()}/api/v1/${joinedPath}${trailingSlash}${query}`;

  const cookieStore = await cookies();
  let access = cookieStore.get(ACCESS_COOKIE)?.value;
  let refreshedTokens: { access: string; refresh?: string } | null = null;

  const contentType = req.headers.get("content-type") || "";
  const idempotencyKey = req.headers.get("idempotency-key");
  const forwardedIp = getForwardedIpHeader(req);
  const isBodyMethod = !["GET", "HEAD", "DELETE"].includes(req.method);
  const rawBody = isBodyMethod ? await req.arrayBuffer() : undefined;

  const buildHeaders = (token?: string) => {
    const h = new Headers(forwardedIp);
    if (contentType) h.set("Content-Type", contentType);
    if (idempotencyKey) h.set("Idempotency-Key", idempotencyKey);
    if (token) h.set("Authorization", `Bearer ${token}`);
    return h;
  };

  try {
    let backendResp = await fetch(targetUrl, {
      method: req.method,
      headers: buildHeaders(access),
      body: rawBody && rawBody.byteLength > 0 ? rawBody : undefined,
      cache: "no-store",
    });

    if (backendResp.status === 401) {
      refreshedTokens = await refreshAccessToken();
      if (refreshedTokens?.access) {
        access = refreshedTokens.access;
        backendResp = await fetch(targetUrl, {
          method: req.method,
          headers: buildHeaders(access),
          body: rawBody && rawBody.byteLength > 0 ? rawBody : undefined,
          cache: "no-store",
        });
      }
    }

    const respContentType = backendResp.headers.get("content-type") || "application/json";
    const respBuffer = await backendResp.arrayBuffer();

    const nextRes = new NextResponse(respBuffer, {
      status: backendResp.status,
      headers: { "Content-Type": respContentType },
    });

    const replayHeader = backendResp.headers.get("x-idempotent-replayed");
    if (replayHeader) {
      nextRes.headers.set("X-Idempotent-Replayed", replayHeader);
    }

    if (refreshedTokens?.access) {
      applyAuthCookies(nextRes, refreshedTokens.access, refreshedTokens.refresh, req);
    } else if (backendResp.status === 401 && !access) {
      clearAuthCookies(nextRes);
    }

    return nextRes;
  } catch {
    return NextResponse.json(
      { detail: "Backend API is temporarily unreachable. Please try again in a moment." },
      { status: 503 }
    );
  }
}

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
