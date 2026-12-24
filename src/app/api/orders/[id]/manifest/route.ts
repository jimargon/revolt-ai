import type { NextRequest } from "next/server";
import {
  isErrorResponse,
  jsonError,
  requireSession,
  serverError,
} from "@/lib/api";
import { generateManifestPdf } from "@/lib/manifest-pdf";
import { fetchOrderBundle } from "@/lib/orders";

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  const session = requireSession(request);
  if (isErrorResponse(session)) {
    return session;
  }

  const { id } = await context.params;

  try {
    const bundle = await fetchOrderBundle(id);
    if (!bundle) {
      return jsonError(404, "ORDER_NOT_FOUND", "Order tidak ditemukan.");
    }

    const { order, assessment, partner } = bundle;

    if (order.status !== "APPROVED" || !order.manifest_code) {
      return jsonError(
        409,
        "MANIFEST_NOT_AVAILABLE",
        "Manifest hanya tersedia setelah order disetujui teknisi (HITL).",
        { status: order.status },
      );
    }

    if (!assessment || !partner || !order.approved_at || !order.approved_by) {
      return jsonError(
        500,
        "MANIFEST_DATA_INCOMPLETE",
        "Data manifest belum lengkap sehingga PDF belum dapat dibuat.",
      );
    }

    const pdf = generateManifestPdf({
      manifest_code: order.manifest_code,
      approved_at: order.approved_at,
      approved_by: order.approved_by,
      vehicle_model: assessment.vehicle_model,
      chemistry: assessment.chemistry,
      capacity_kwh: assessment.capacity_kwh,
      soh_pct: assessment.soh_pct,
      cycle_count: assessment.cycle_count,
      physical_status: assessment.physical_status,
      safety_flag: assessment.safety_flag,
      pathway: assessment.recommended_pathway,
      partner_name: partner.name,
      partner_city: partner.city,
      net_value_idr: order.net_value_idr,
    });

    return new Response(pdf.buffer as ArrayBuffer, {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${order.manifest_code}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return serverError(
      error,
      "PDF manifest belum dapat dibuat. Periksa koneksi Supabase dan konfigurasi server.",
    );
  }
}
