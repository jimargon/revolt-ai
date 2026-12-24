import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  isErrorResponse,
  jsonError,
  jsonOk,
  requireSession,
  serverError,
} from "@/lib/api";
import { getSupabaseAdmin } from "@/lib/supabase";

const querySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export async function GET(request: NextRequest) {
  const session = requireSession(request);
  if (isErrorResponse(session)) {
    return session;
  }

  const parsed = querySchema.safeParse({
    limit: request.nextUrl.searchParams.get("limit") ?? undefined,
  });

  if (!parsed.success) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      "Parameter limit harus berupa bilangan bulat 1 sampai 100.",
    );
  }

  try {
    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("webhook_logs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(parsed.data.limit);

    if (error) {
      throw new Error(`Gagal membaca webhook dari Supabase: ${error.message}`);
    }

    const webhooks = (data ?? []).map((row) => {
      const record = row as Record<string, unknown>;
      const payload =
        record.payload_json &&
        typeof record.payload_json === "object" &&
        !Array.isArray(record.payload_json)
          ? (record.payload_json as Record<string, unknown>)
          : {};

      return {
        id: String(record.id),
        order_id: String(record.order_id),
        partner_name: String(record.partner_name),
        endpoint_url: String(record.endpoint_url),
        manifest_code:
          typeof payload.manifest_code === "string"
            ? payload.manifest_code
            : null,
        payload_json: record.payload_json,
        http_status: Number(record.http_status),
        created_at: String(record.created_at),
        simulation: true,
        data_label: "Data Sintetis",
      };
    });

    return jsonOk({
      webhooks,
      total: webhooks.length,
      simulation: true,
      message:
        "Inbox ini adalah simulasi webhook mitra. Payload dicatat di database dan tidak dikirim ke server mitra sungguhan.",
    });
  } catch (error) {
    return serverError(
      error,
      "Inbox webhook simulasi belum dapat dimuat. Periksa koneksi Supabase dan konfigurasi server.",
    );
  }
}
