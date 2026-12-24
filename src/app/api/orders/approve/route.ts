import { randomBytes } from "node:crypto";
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
  type DisposalOrderRow,
} from "@/lib/orders";
import { getSupabaseAdmin } from "@/lib/supabase";

const approveSchema = z.object({
  order_id: z.string().uuid("ID order belum valid."),
  selected_partner_id: z
    .string()
    .uuid("ID mitra terpilih belum valid.")
    .optional(),
  safety_confirmed: z.boolean().optional().default(false),
});

function manifestCode(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const value = (type: string) =>
    parts.find((part) => part.type === type)?.value ?? "";
  const date = `${value("year")}${value("month")}${value("day")}`;
  const suffix = randomBytes(3)
    .toString("hex")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 4)
    .padStart(4, "0");
  return `RV-MNF-${date}-${suffix}`;
}

export async function POST(request: NextRequest) {
  const session = requireSession(request);
  if (isErrorResponse(session)) {
    return session;
  }

  const body = await parseJsonBody(request, approveSchema);
  if (body instanceof NextResponse) {
    return body;
  }

  try {
    const bundle = await fetchOrderBundle(body.order_id);
    if (!bundle) {
      return jsonError(404, "ORDER_NOT_FOUND", "Order tidak ditemukan.");
    }

    const { order, assessment } = bundle;
    if (!assessment) {
      return jsonError(
        500,
        "ASSESSMENT_NOT_FOUND",
        "Data asesmen untuk order ini tidak ditemukan.",
      );
    }

    if (order.status !== "PENDING_APPROVAL") {
      return jsonError(
        409,
        "ORDER_ALREADY_DECIDED",
        "Order ini sudah diputuskan dan tidak dapat disetujui lagi.",
        { status: order.status },
      );
    }

    const selectedPartnerId =
      body.selected_partner_id ?? order.partner_id;
    const selectedOption = order.candidate_options_json.find(
      (option) => option.partner_id === selectedPartnerId,
    );

    if (!selectedOption) {
      return jsonError(
        400,
        "PARTNER_NOT_CANDIDATE",
        "Mitra terpilih bukan salah satu opsi hasil analisis agen untuk order ini.",
      );
    }

    if (assessment.safety_flag && body.safety_confirmed !== true) {
      return jsonError(
        422,
        "SAFETY_CONFIRMATION_REQUIRED",
        "Safety Flag B3 aktif. Teknisi wajib mengonfirmasi prosedur isolasi dan pengemasan limbah B3 sebelum order disetujui.",
      );
    }

    const supabase = getSupabaseAdmin();
    const approvedAt = new Date().toISOString();
    let approvedOrder: DisposalOrderRow | null = null;
    let lastErrorMessage = "";

    for (let attempt = 0; attempt < 3 && !approvedOrder; attempt += 1) {
      const code = manifestCode();
      const { data, error } = await supabase
        .from("disposal_orders")
        .update({
          status: "APPROVED",
          partner_id: selectedOption.partner_id,
          net_value_idr: selectedOption.net_value_idr,
          safety_confirmed: body.safety_confirmed,
          approved_by: session.name,
          approved_at: approvedAt,
          manifest_code: code,
          rejection_reason: null,
        })
        .eq("id", order.id)
        .eq("status", "PENDING_APPROVAL")
        .select("*")
        .maybeSingle();

      if (data) {
        approvedOrder = mapOrder(data as Record<string, unknown>);
        break;
      }

      lastErrorMessage = error?.message ?? "";
      const isManifestCollision =
        error?.code === "23505" ||
        lastErrorMessage.toLowerCase().includes("manifest_code");

      if (!isManifestCollision) {
        break;
      }
    }

    if (!approvedOrder) {
      if (!lastErrorMessage) {
        return jsonError(
          409,
          "ORDER_ALREADY_DECIDED",
          "Order ini sudah diputuskan oleh proses lain dan tidak dapat disetujui lagi.",
        );
      }
      throw new Error(`Gagal menyetujui order di Supabase: ${lastErrorMessage}`);
    }

    const payload = {
      event: "order.approved",
      simulation: true,
      data_label: "Data Sintetis",
      manifest_code: approvedOrder.manifest_code,
      order_id: approvedOrder.id,
      assessment_id: assessment.id,
      battery: {
        vehicle_model: assessment.vehicle_model,
        chemistry: assessment.chemistry,
        capacity_kwh: assessment.capacity_kwh,
        soh_pct: assessment.soh_pct,
        cycle_count: assessment.cycle_count,
        physical_status: assessment.physical_status,
        workshop_city: assessment.workshop_city,
      },
      pathway: assessment.recommended_pathway,
      safety_flag: assessment.safety_flag,
      safety_confirmed: approvedOrder.safety_confirmed,
      partner: {
        id: selectedOption.partner_id,
        name: selectedOption.name,
        city: selectedOption.city,
      },
      valuation: {
        gross_value_idr: selectedOption.gross_value_idr,
        logistics_fee_idr: selectedOption.logistics_fee_idr,
        net_value_idr: selectedOption.net_value_idr,
      },
      approved_by: approvedOrder.approved_by,
      approved_at: approvedOrder.approved_at,
      human_in_the_loop: true,
    };

    let webhookLog: Record<string, unknown> | null = null;
    let webhookError: string | null = null;

    for (let attempt = 0; attempt < 2 && !webhookLog; attempt += 1) {
      const { data, error } = await supabase
        .from("webhook_logs")
        .insert({
          order_id: approvedOrder.id,
          partner_name: selectedOption.name,
          endpoint_url: selectedOption.webhook_endpoint,
          payload_json: payload,
          http_status: 200,
        })
        .select("*")
        .single();

      if (data) {
        webhookLog = data as Record<string, unknown>;
      } else {
        webhookError = error?.message ?? "Gagal mencatat webhook simulasi.";
      }
    }

    const presented = presentOrder({
      order: approvedOrder,
      assessment,
      partner: selectedOption,
    });

    return jsonOk({
      order: presented,
      manifest: {
        manifest_code: approvedOrder.manifest_code,
        download_url: presented.manifest_download_url,
        approved_by: approvedOrder.approved_by,
        approved_at: approvedOrder.approved_at,
        partner: selectedOption,
        net_value_idr: approvedOrder.net_value_idr,
      },
      webhook_log: webhookLog,
      webhook_error: webhookLog ? null : webhookError,
      message: webhookLog
        ? "Order disetujui teknisi, manifest dibuat, dan webhook simulasi dicatat di inbox mitra."
        : "Order disetujui teknisi dan manifest dibuat, tetapi pencatatan webhook simulasi gagal. Periksa log server.",
    });
  } catch (error) {
    return serverError(
      error,
      "Order belum dapat disetujui. Periksa koneksi Supabase dan konfigurasi server, lalu coba lagi.",
    );
  }
}
