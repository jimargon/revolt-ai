import { unstable_rethrow } from "next/navigation";
import { NextResponse, type NextRequest } from "next/server";
import {
  SESSION_COOKIE_NAME,
  createDemoSessionToken,
  sessionCookieOptions,
} from "@/lib/auth";
import { jsonError } from "@/lib/api";

/**
 * QR / judge preview entry point. Creates the same signed demo session as
 * the login form, then redirects to the dashboard.
 */
export function GET(request: NextRequest) {
  try {
    const response = NextResponse.redirect(new URL("/", request.url));
    response.cookies.set(
      SESSION_COOKIE_NAME,
      createDemoSessionToken(),
      sessionCookieOptions(),
    );
    return response;
  } catch (error) {
    unstable_rethrow(error);
    console.error(
      "[revolt-ai-backend] Gagal membuat sesi demo:",
      error instanceof Error ? error.message : "error tidak dikenal",
    );
    return jsonError(
      500,
      "SESSION_CONFIG_ERROR",
      "Sesi demo belum dapat dibuat karena konfigurasi server belum lengkap.",
    );
  }
}
