import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  DEMO_ACCOUNT,
  SESSION_COOKIE_NAME,
  createDemoSessionToken,
  isDemoCredential,
  sessionCookieOptions,
} from "@/lib/auth";
import { jsonError, parseJsonBody } from "@/lib/api";

const loginSchema = z.object({
  email: z.string().trim().email("Format email belum valid."),
  password: z.string().min(1, "Kata sandi wajib diisi."),
});

export async function POST(request: NextRequest) {
  const body = await parseJsonBody(request, loginSchema);
  if (body instanceof NextResponse) {
    return body;
  }

  if (!isDemoCredential(body.email, body.password)) {
    return jsonError(
      401,
      "INVALID_CREDENTIALS",
      "Email atau kata sandi demo tidak cocok.",
    );
  }

  try {
    const response = NextResponse.json({
      ok: true,
      data: {
        user: {
          email: DEMO_ACCOUNT.email,
          name: DEMO_ACCOUNT.name,
        },
        redirect_to: "/",
      },
    });
    response.cookies.set(
      SESSION_COOKIE_NAME,
      createDemoSessionToken(),
      sessionCookieOptions(),
    );
    return response;
  } catch (error) {
    console.error(
      "[revolt-ai-backend] Gagal membuat sesi login:",
      error instanceof Error ? error.message : "error tidak dikenal",
    );
    return jsonError(
      500,
      "SESSION_CONFIG_ERROR",
      "Sesi demo belum dapat dibuat karena konfigurasi server belum lengkap.",
    );
  }
}
