import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import {
  isErrorResponse,
  jsonError,
  jsonOk,
  parseJsonBody,
  requireSession,
  serverError,
} from "@/lib/api";
import {
  fetchOrderBundle,
  mapOrder,
  presentOrder,
} from "@/lib/orders";
import { getSupabaseAdmin } from "@/lib/supabase";

const rejectSchema = z.object({
  order_id: z.string().uuid("ID order belum valid."),
  rejection_reason: z
    .string()
    .trim()
    .min(1, "Alasan penolakan wajib diisi.")
    .max(1000, "Alasan penolakan terlalu panjang.")
    .optional(),
  reason: z
    .string()
    .trim()
    .min(1, "Alasan penolakan wajib diisi.")
    .max(1000, "Alasan penolakan terlalu panjang.")
    .optional(),
});

export async function POST(request: NextRequest) {
  const session = requireSession(request);
  if (isErrorResponse(session)) {
    return session;
  }

  const body = await parseJsonBody(request, rejectSchema);
  if (body instanceof NextResponse) {
    return body;
  }

  try {
    const bundle = await fetchOrderBundle(body.order_id);
    if (!bundle) {
      return jsonError(404, "ORDER_NOT_FOUND", "Order tidak ditemukan.");
    }

    if (bundle.order.status !== "PENDING_APPROVAL") {
      return jsonError(
        409,
        "ORDER_ALREADY_DECIDED",
        "Order ini sudah diputuskan dan tidak dapat ditolak lagi.",
        { status: bundle.order.status },
      );
    }

    const reason =
      body.rejection_reason ??
      body.reason ??
      "Ditahan untuk inspeksi lanjutan oleh teknisi.";

    const supabase = getSupabaseAdmin();
    const { data, error } = await supabase
      .from("disposal_orders")
      .update({
        status: "REJECTED",
        rejection_reason: reason,
        safety_confirmed: false,
        approved_by: null,
        approved_at: null,
        manifest_code: null,
      })
      .eq("id", bundle.order.id)
      .eq("status", "PENDING_APPROVAL")
      .select("*")
      .maybeSingle();

    if (error) {
      throw new Error(`Gagal menolak order di Supabase: ${error.message}`);
    }
    if (!data) {
      return jsonError(
        409,
        "ORDER_ALREADY_DECIDED",
        "Order ini sudah diputuskan oleh proses lain dan tidak dapat ditolak lagi.",
      );
    }

    const rejectedOrder = mapOrder(data as Record<string, unknown>);

    return jsonOk({
      order: presentOrder({
        order: rejectedOrder,
        assessment: bundle.assessment,
        partner: bundle.partner,
      }),
      message:
        "Order ditolak/ditahan oleh teknisi. Tidak ada webhook simulasi atau manifest yang dibuat.",
    });
  } catch (error) {
    return serverError(
      error,
      "Order belum dapat ditolak. Periksa koneksi Supabase dan konfigurasi server, lalu coba lagi.",
    );
  }
}
