import {
  estimateNetValuation,
  evaluateBatteryGrade,
  queryOfftakerPartners,
  type BatteryGradeResult,
  type Chemistry,
  type OfftakerPartner,
  type PartnerOption,
  type PhysicalStatus,
} from "@/lib/agent-tools";

export interface BatteryAnalysisInput {
  vehicle_model: string;
  chemistry: Chemistry;
  capacity_kwh: number;
  soh_pct: number;
  cycle_count: number;
  physical_status: PhysicalStatus;
  workshop_city: string;
  notes?: string;
}

export interface AgentTraceStep {
  step: number;
  tool: string;
  status: "completed";
  mode: "gemini" | "fallback";
  summary: string;
  output: unknown;
  started_at: string;
  completed_at: string;
}

export interface AgentAnalysisResult {
  mode: "gemini" | "fallback";
  fallback_reason: string | null;
  grade: BatteryGradeResult;
  partners: OfftakerPartner[];
  partner_options: PartnerOption[];
  trace: AgentTraceStep[];
  model_summary: string | null;
}

export function makeTraceStep(input: {
  step: number;
  tool: string;
  mode: "gemini" | "fallback";
  summary: string;
  output: unknown;
  startedAt: Date;
}): AgentTraceStep {
  return {
    step: input.step,
    tool: input.tool,
    status: "completed",
    mode: input.mode,
    summary: input.summary,
    output: input.output,
    started_at: input.startedAt.toISOString(),
    completed_at: new Date().toISOString(),
  };
}

export function formatIdr(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Deterministic orchestrator. It runs exactly the same three tools, in the
 * same order, when Gemini is unavailable or its tool calls are incomplete.
 * The trace honestly labels every step as fallback.
 */
export async function runDeterministicAgent(
  input: BatteryAnalysisInput,
  fallbackReason: string,
): Promise<AgentAnalysisResult> {
  const trace: AgentTraceStep[] = [];

  let startedAt = new Date();
  const grade = evaluateBatteryGrade({
    soh_pct: input.soh_pct,
    cycle_count: input.cycle_count,
    chemistry: input.chemistry,
    physical_status: input.physical_status,
  });
  trace.push(
    makeTraceStep({
      step: 1,
      tool: "evaluate_battery_grade",
      mode: "fallback",
      summary: `Jalur ${grade.grade_label} ditentukan dari SoH ${input.soh_pct}% dan kondisi fisik baterai.`,
      output: grade,
      startedAt,
    }),
  );

  startedAt = new Date();
  const partners = await queryOfftakerPartners({
    pathway: grade.pathway,
    chemistry: input.chemistry,
  });
  trace.push(
    makeTraceStep({
      step: 2,
      tool: "query_offtaker_partners",
      mode: "fallback",
      summary: `${partners.length} mitra ${grade.grade_label} yang menerima kimia ${input.chemistry} ditemukan di Supabase.`,
      output: partners,
      startedAt,
    }),
  );

  startedAt = new Date();
  const partnerOptions = estimateNetValuation({
    capacity_kwh: input.capacity_kwh,
    soh_pct: input.soh_pct,
    workshop_city: input.workshop_city,
    partners,
  });
  const recommended = partnerOptions[0];
  trace.push(
    makeTraceStep({
      step: 3,
      tool: "estimate_net_valuation",
      mode: "fallback",
      summary: recommended
        ? `Nilai bersih tertinggi ${formatIdr(recommended.net_value_idr)} dari ${recommended.name}. Menunggu persetujuan teknisi (HITL).`
        : "Tidak ada mitra yang cocok. Menunggu peninjauan teknisi (HITL).",
      output: partnerOptions,
      startedAt,
    }),
  );

  return {
    mode: "fallback",
    fallback_reason: fallbackReason,
    grade,
    partners,
    partner_options: partnerOptions,
    trace,
    model_summary: null,
  };
}
