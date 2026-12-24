import { NextResponse } from "next/server";
import {
  SESSION_COOKIE_NAME,
  clearedSessionCookieOptions,
} from "@/lib/auth";

export function POST() {
  const response = NextResponse.json({
    ok: true,
    data: {
      message: "Sesi demo telah diakhiri.",
      redirect_to: "/login",
    },
  });
  response.cookies.set(
    SESSION_COOKIE_NAME,
    "",
    clearedSessionCookieOptions(),
  );
  return response;
}
