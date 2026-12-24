import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

export const SESSION_COOKIE_NAME = "revolt_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

export const DEMO_ACCOUNT = {
  email: "bengkel.demo@revolt.ai",
  password: "ReVolt2026!",
  name: "Teknisi Demo — Bengkel EV Nusantara (Sintetis)",
} as const;

export interface DemoSession {
  sub: string;
  email: string;
  name: string;
  iat: number;
  exp: number;
}

function getSessionSecret(): string {
  const secret = process.env.DEMO_SESSION_SECRET?.trim();
  if (!secret) {
    throw new Error(
      "Konfigurasi server belum lengkap: environment variable DEMO_SESSION_SECRET belum diatur.",
    );
  }
  return secret;
}

function base64UrlEncode(value: string): string {
  return Buffer.from(value, "utf8").toString("base64url");
}

function sign(payload: string): string {
  return createHmac("sha256", getSessionSecret())
    .update(payload)
    .digest("base64url");
}

function safeEqual(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);
  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }
  return timingSafeEqual(leftBuffer, rightBuffer);
}

export function isDemoCredential(email: string, password: string): boolean {
  return (
    safeEqual(email.trim().toLowerCase(), DEMO_ACCOUNT.email) &&
    safeEqual(password, DEMO_ACCOUNT.password)
  );
}

export function createDemoSessionToken(now = new Date()): string {
  const issuedAt = Math.floor(now.getTime() / 1000);
  const session: DemoSession = {
    sub: "demo-bengkel",
    email: DEMO_ACCOUNT.email,
    name: DEMO_ACCOUNT.name,
    iat: issuedAt,
    exp: issuedAt + SESSION_MAX_AGE_SECONDS,
  };
  const payload = base64UrlEncode(JSON.stringify(session));
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(
  token: string | undefined | null,
  now = new Date(),
): DemoSession | null {
  if (!token) {
    return null;
  }

  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) {
    return null;
  }

  let expectedSignature: string;
  try {
    expectedSignature = sign(payload);
  } catch {
    return null;
  }

  if (!safeEqual(signature, expectedSignature)) {
    return null;
  }

  try {
    const session = JSON.parse(
      Buffer.from(payload, "base64url").toString("utf8"),
    ) as Partial<DemoSession>;

    if (
      session.sub !== "demo-bengkel" ||
      session.email !== DEMO_ACCOUNT.email ||
      session.name !== DEMO_ACCOUNT.name ||
      typeof session.iat !== "number" ||
      typeof session.exp !== "number" ||
      session.exp <= Math.floor(now.getTime() / 1000)
    ) {
      return null;
    }

    return session as DemoSession;
  } catch {
    return null;
  }
}

export function getSessionFromRequest(
  request: NextRequest,
): DemoSession | null {
  return verifySessionToken(request.cookies.get(SESSION_COOKIE_NAME)?.value);
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  };
}

export function clearedSessionCookieOptions() {
  return {
    ...sessionCookieOptions(),
    maxAge: 0,
  };
}
