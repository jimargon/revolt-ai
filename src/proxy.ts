import { NextResponse, type NextRequest } from "next/server";
import { getSessionFromRequest } from "@/lib/auth";

const PROTECTED_PAGES = new Set([
  "/",
  "/triage",
  "/partners",
  "/webhook-inbox",
]);

/**
 * Next.js 16 route protection. Proxy replaces the older middleware file
 * convention. Page routes redirect to /login; API routes return JSON 401.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (pathname.startsWith("/api/auth/")) {
    return NextResponse.next();
  }

  const isProtectedPage = PROTECTED_PAGES.has(pathname);
  const isProtectedApi = pathname.startsWith("/api/");

  if (!isProtectedPage && !isProtectedApi) {
    return NextResponse.next();
  }

  if (getSessionFromRequest(request)) {
    return NextResponse.next();
  }

  if (isProtectedApi) {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "UNAUTHORIZED",
          message:
            "Sesi demo belum aktif. Silakan masuk melalui halaman login atau tautan demo.",
        },
      },
      { status: 401 },
    );
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    "/",
    "/triage",
    "/partners",
    "/webhook-inbox",
    "/api/:path*",
  ],
};
