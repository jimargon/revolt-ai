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
import { runAgentAnalysis } from "@/lib/agent-runner";
import { mapAssessment, mapOrder, presentOrder } from "@/lib/orders";
import { getSupabaseAdmin } from "@/lib/supabase";

const analyzeSchema = z.object({
  vehicle_model: z
    .string()
    .trim()
    .min(1, "Model mobil wajib diisi.")
    .max(120, "Model mobil terlalu panjang."),
  chemistry: z.enum(["LFP", "NMC"], {
    message: "Kimia baterai harus LFP atau NMC.",
  }),
  capacity_kwh: z
    .number({ message: "Kapasitas pack wajib berupa angka." })
    .positive("Kapasitas pack harus lebih dari 0 kWh.")
    .max(9999.99, "Kapasitas pack terlalu besar."),
  soh_pct: z
    .number({ message: "SoH wajib berupa angka." })
    .min(0, "SoH tidak boleh kurang dari 0%.")
    .max(100, "SoH tidak boleh lebih dari 100%."),
  cycle_count: z
    .number({ message: "Jumlah siklus wajib berupa angka." })
    .int("Jumlah siklus harus berupa bilangan bulat.")
    .min(0, "Jumlah siklus tidak boleh negatif."),
  physical_status: z.enum(
    ["NORMAL", "LOCAL_MODULE_ISSUE", "SWELLING_OR_LEAK"],
    {
      message: "Kondisi fisik baterai belum valid.",
    },
  ),
  workshop_city: z
    .string({ message: "Kota bengkel wajib diisi." })
    .trim()
    .min(1, "Kota bengkel wajib diisi.")
    .max(80, "Kota bengkel terlalu panjang."),
  notes: z
    .string()
    .trim()
    .max(1000, "Catatan tambahan terlalu panjang.")
    .optional()
    .nullable(),
});

export async function POST(request: NextRequest) {
  const session = requireSession(request);
  if (isErrorResponse(session)) {
    return session;
  }

  const body = await parseJsonBody(request, analyzeSchema);
  if (body instanceof NextResponse) {
    return body;
  }

  try {
    const analysis = await runAgentAnalysis({
      ...body,
      notes: body.notes ?? undefined,
    });

    if (analysis.partner_options.length === 0) {
      return jsonError(
        422,
        "NO_PARTNER_AVAILABLE",
        "Tidak ada mitra sintetis yang cocok dengan jalur dan kimia baterai ini.",
      );
    }

    const recommended = analysis.partner_options[0];
    const supabase = getSupabaseAdmin();

    const traceForStorage = {
      mode: analysis.mode,
      fallback_reason: analysis.fallback_reason,
      model: analysis.mode === "gemini" ? "gemini-3.5-flash-lite" : null,
      model_summary: analysis.model_summary,
      steps: analysis.trace,
    };

    const { data: assessmentData, error: assessmentError } = await supabase
      .from("battery_assessments")
      .insert({
        vehicle_model: body.vehicle_model,
        chemistry: body.chemistry,
        capacity_kwh: body.capacity_kwh,
        soh_pct: body.soh_pct,
        cycle_count: body.cycle_count,
        physical_status: body.physical_status,
        workshop_city: body.workshop_city,
        notes: body.notes?.trim() ? body.notes.trim() : null,
        recommended_pathway: analysis.grade.pathway,
        safety_flag: analysis.grade.safety_flag,
        agent_reasoning: analysis.grade.reasoning_summary,
        agent_trace_json: traceForStorage,
      })
      .select("*")
      .single();

    if (assessmentError || !assessmentData) {
      throw new Error(
        `Gagal menyimpan asesmen ke Supabase: ${assessmentError?.message ?? "data kosong"}`,
      );
    }

    const assessment = mapAssessment(
      assessmentData as Record<string, unknown>,
    );

    const { data: orderData, error: orderError } = await supabase
      .from("disposal_orders")
      .insert({
        assessment_id: assessment.id,
        partner_id: recommended.partner_id,
        candidate_options_json: analysis.partner_options,
        net_value_idr: recommended.net_value_idr,
        status: "PENDING_APPROVAL",
        safety_confirmed: false,
      })
      .select("*")
      .single();

    if (orderError || !orderData) {
      await supabase
        .from("battery_assessments")
        .delete()
        .eq("id", assessment.id);
      throw new Error(
        `Gagal menyimpan order ke Supabase: ${orderError?.message ?? "data kosong"}`,
      );
    }

    const order = mapOrder(orderData as Record<string, unknown>);

    return jsonOk(
      {
        mode: analysis.mode,
        fallback_reason: analysis.fallback_reason,
        model_summary: analysis.model_summary,
        assessment,
        order: presentOrder({
          order,
          assessment,
          partner: recommended,
        }),
        recommendation: {
          pathway: analysis.grade.pathway,
          grade_label: analysis.grade.grade_label,
          safety_flag: analysis.grade.safety_flag,
          risk_note: analysis.grade.risk_note,
          reasoning_summary: analysis.grade.reasoning_summary,
          recommended_partner_id: recommended.partner_id,
          recommended_net_value_idr: recommended.net_value_idr,
          status: "PENDING_APPROVAL",
          message:
            "Analisis selesai dan berhenti di gerbang persetujuan teknisi (HITL). Order belum dieksekusi.",
        },
        partner_options: analysis.partner_options,
        agent_trace: analysis.trace,
        agent_log: analysis.trace,
      },
      201,
    );
  } catch (error) {
    return serverError(
      error,
      "Analisis agen belum dapat diselesaikan. Periksa koneksi Supabase dan konfigurasi server, lalu coba lagi.",
    );
  }
}
