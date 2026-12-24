import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionFromRequest, type DemoSession } from "@/lib/auth";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json({ ok: true, data }, { status });
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  details?: unknown,
) {
  return NextResponse.json(
    {
      ok: false,
      error: {
        code,
        message,
        ...(details === undefined ? {} : { details }),
      },
    },
    { status },
  );
}

export function unauthorized() {
  return jsonError(
    401,
    "UNAUTHORIZED",
    "Sesi demo belum aktif. Silakan masuk melalui halaman login atau tautan demo.",
  );
}

export function requireSession(
  request: NextRequest,
): DemoSession | NextResponse {
  const session = getSessionFromRequest(request);
  return session ?? unauthorized();
}

export function isErrorResponse(
  value: DemoSession | NextResponse,
): value is NextResponse {
  return value instanceof NextResponse;
}

export async function parseJsonBody<T>(
  request: NextRequest,
  schema: z.ZodType<T>,
): Promise<T | NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError(400, "INVALID_JSON", "Isi permintaan harus berupa JSON yang valid.");
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      "Data yang dikirim belum valid. Periksa kembali isian formulir.",
      parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    );
  }

  return parsed.data;
}

export function serverError(error: unknown, fallbackMessage: string) {
  const message = error instanceof Error ? error.message : fallbackMessage;
  console.error("[revolt-ai-backend]", message);
  return jsonError(500, "INTERNAL_ERROR", fallbackMessage);
}
