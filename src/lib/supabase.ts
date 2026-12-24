import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Server-only Supabase client.
 *
 * The browser must never import this module: SUPABASE_SERVICE_ROLE_KEY may
 * contain either the legacy service_role JWT or the newer sb_secret_ key, and
 * both bypass Row Level Security. API routes check the demo session first.
 */

let cachedClient: SupabaseClient | null = null;

function requireEnv(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(
      `Konfigurasi server belum lengkap: environment variable ${name} belum diatur.`,
    );
  }
  return value;
}

export function getSupabaseAdmin(): SupabaseClient {
  if (typeof window !== "undefined") {
    throw new Error("Klien Supabase admin hanya boleh dipakai di server.");
  }

  if (cachedClient) {
    return cachedClient;
  }

  const url = requireEnv("NEXT_PUBLIC_SUPABASE_URL");
  const serviceKey = requireEnv("SUPABASE_SERVICE_ROLE_KEY");

  cachedClient = createClient(url, serviceKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
    global: {
      headers: {
        "x-client-info": "revolt-ai-backend",
      },
    },
  });

  return cachedClient;
}
