import type { NextRequest } from "next/server";
import {
  isErrorResponse,
  jsonOk,
  requireSession,
  serverError,
} from "@/lib/api";
import {
  mapAssessment,
  mapOrder,
  mapPartnerSummary,
  presentOrder,
} from "@/lib/orders";
import { getSupabaseAdmin } from "@/lib/supabase";

export async function GET(request: NextRequest) {
  const session = requireSession(request);
  if (isErrorResponse(session)) {
    return session;
  }

  try {
    const supabase = getSupabaseAdmin();

    const [
      { data: orderRows, error: orderError },
      { data: assessmentRows, error: assessmentError },
      { data: partnerRows, error: partnerError },
    ] = await Promise.all([
      supabase
        .from("disposal_orders")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("battery_assessments")
        .select("*")
        .order("created_at", { ascending: false }),
      supabase
        .from("offtaker_partners")
        .select(
          "id,name,partner_type,accepted_chemistry,city,rate_per_kwh_idr,logistics_base_fee_idr,webhook_endpoint",
        ),
    ]);

    if (orderError) {
      throw new Error(`Gagal membaca order dari Supabase: ${orderError.message}`);
    }
    if (assessmentError) {
      throw new Error(
        `Gagal membaca asesmen dari Supabase: ${assessmentError.message}`,
      );
    }
    if (partnerError) {
      throw new Error(`Gagal membaca mitra dari Supabase: ${partnerError.message}`);
    }

    const assessments = (assessmentRows ?? []).map((row) =>
      mapAssessment(row as Record<string, unknown>),
    );
    const assessmentById = new Map(
      assessments.map((assessment) => [assessment.id, assessment]),
    );
    const partnerById = new Map(
      (partnerRows ?? []).map((row) => {
        const partner = mapPartnerSummary(row as Record<string, unknown>);
        return [partner.id, partner] as const;
      }),
    );

    const orders = (orderRows ?? []).map((row) => {
      const order = mapOrder(row as Record<string, unknown>);
      return presentOrder({
        order,
        assessment: assessmentById.get(order.assessment_id) ?? null,
        partner: partnerById.get(order.partner_id) ?? null,
      });
    });

    const pathwayDistribution = {
      SECOND_LIFE_BESS: 0,
      REFURBISH: 0,
      RECYCLE_B3: 0,
    };
    for (const assessment of assessments) {
      pathwayDistribution[assessment.recommended_pathway] += 1;
    }

    const summary = {
      total_analyzed: assessments.length,
      pending_approval: orders.filter(
        (order) => order.status === "PENDING_APPROVAL",
      ).length,
      approved: orders.filter((order) => order.status === "APPROVED").length,
      rejected: orders.filter((order) => order.status === "REJECTED").length,
      total_circular_value_idr: orders
        .filter((order) => order.status === "APPROVED")
        .reduce((total, order) => total + order.net_value_idr, 0),
    };

    return jsonOk({
      summary,
      kpi: summary,
      pathway_distribution: pathwayDistribution,
      orders,
    });
  } catch (error) {
    return serverError(
      error,
      "Daftar order belum dapat dimuat. Periksa koneksi Supabase dan konfigurasi server.",
    );
  }
}
