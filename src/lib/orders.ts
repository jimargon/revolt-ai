import type {
  Chemistry,
  PartnerOption,
  Pathway,
  PhysicalStatus,
} from "@/lib/agent-tools";
import { getSupabaseAdmin } from "@/lib/supabase";

export interface BatteryAssessmentRow {
  id: string;
  vehicle_model: string;
  chemistry: Chemistry;
  capacity_kwh: number;
  soh_pct: number;
  cycle_count: number;
  physical_status: PhysicalStatus;
  workshop_city: string;
  notes: string | null;
  recommended_pathway: Pathway;
  safety_flag: boolean;
  agent_reasoning: string;
  agent_trace_json: unknown;
  created_at: string;
}

export interface DisposalOrderRow {
  id: string;
  assessment_id: string;
  partner_id: string;
  candidate_options_json: PartnerOption[];
  net_value_idr: number;
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED";
  safety_confirmed: boolean;
  approved_by: string | null;
  rejection_reason: string | null;
  manifest_code: string | null;
  approved_at: string | null;
  created_at: string;
}

export interface PartnerSummary {
  id: string;
  name: string;
  partner_type: Pathway;
  accepted_chemistry: Chemistry[];
  city: string;
  rate_per_kwh_idr: number;
  logistics_base_fee_idr: number;
  webhook_endpoint: string;
}

export function mapAssessment(
  row: Record<string, unknown>,
): BatteryAssessmentRow {
  return {
    id: String(row.id),
    vehicle_model: String(row.vehicle_model),
    chemistry: row.chemistry as Chemistry,
    capacity_kwh: Number(row.capacity_kwh),
    soh_pct: Number(row.soh_pct),
    cycle_count: Number(row.cycle_count),
    physical_status: row.physical_status as PhysicalStatus,
    workshop_city: String(row.workshop_city),
    notes: typeof row.notes === "string" ? row.notes : null,
    recommended_pathway: row.recommended_pathway as Pathway,
    safety_flag: Boolean(row.safety_flag),
    agent_reasoning: String(row.agent_reasoning),
    agent_trace_json: row.agent_trace_json ?? [],
    created_at: String(row.created_at),
  };
}

export function mapOrder(row: Record<string, unknown>): DisposalOrderRow {
  return {
    id: String(row.id),
    assessment_id: String(row.assessment_id),
    partner_id: String(row.partner_id),
    candidate_options_json: Array.isArray(row.candidate_options_json)
      ? (row.candidate_options_json as PartnerOption[])
      : [],
    net_value_idr: Number(row.net_value_idr),
    status: row.status as DisposalOrderRow["status"],
    safety_confirmed: Boolean(row.safety_confirmed),
    approved_by:
      typeof row.approved_by === "string" ? row.approved_by : null,
    rejection_reason:
      typeof row.rejection_reason === "string"
        ? row.rejection_reason
        : null,
    manifest_code:
      typeof row.manifest_code === "string" ? row.manifest_code : null,
    approved_at:
      typeof row.approved_at === "string" ? row.approved_at : null,
    created_at: String(row.created_at),
  };
}

export function mapPartnerSummary(
  row: Record<string, unknown>,
): PartnerSummary {
  return {
    id: String(row.id),
    name: String(row.name),
    partner_type: row.partner_type as Pathway,
    accepted_chemistry: Array.isArray(row.accepted_chemistry)
      ? (row.accepted_chemistry as Chemistry[])
      : [],
    city: String(row.city),
    rate_per_kwh_idr: Number(row.rate_per_kwh_idr),
    logistics_base_fee_idr: Number(row.logistics_base_fee_idr),
    webhook_endpoint: String(row.webhook_endpoint),
  };
}

export async function fetchOrderBundle(orderId: string) {
  const supabase = getSupabaseAdmin();

  const { data: orderData, error: orderError } = await supabase
    .from("disposal_orders")
    .select("*")
    .eq("id", orderId)
    .maybeSingle();

  if (orderError) {
    throw new Error(`Gagal membaca order dari Supabase: ${orderError.message}`);
  }
  if (!orderData) {
    return null;
  }

  const order = mapOrder(orderData as Record<string, unknown>);

  const [
    { data: assessmentData, error: assessmentError },
    { data: partnerData, error: partnerError },
  ] = await Promise.all([
    supabase
      .from("battery_assessments")
      .select("*")
      .eq("id", order.assessment_id)
      .maybeSingle(),
    supabase
      .from("offtaker_partners")
      .select(
        "id,name,partner_type,accepted_chemistry,city,rate_per_kwh_idr,logistics_base_fee_idr,webhook_endpoint",
      )
      .eq("id", order.partner_id)
      .maybeSingle(),
  ]);

  if (assessmentError) {
    throw new Error(
      `Gagal membaca asesmen dari Supabase: ${assessmentError.message}`,
    );
  }
  if (partnerError) {
    throw new Error(`Gagal membaca mitra dari Supabase: ${partnerError.message}`);
  }

  return {
    order,
    assessment: assessmentData
      ? mapAssessment(assessmentData as Record<string, unknown>)
      : null,
    partner: partnerData
      ? mapPartnerSummary(partnerData as Record<string, unknown>)
      : null,
  };
}

export function presentOrder(input: {
  order: DisposalOrderRow;
  assessment: BatteryAssessmentRow | null;
  partner: PartnerSummary | null;
}) {
  return {
    ...input.order,
    assessment: input.assessment,
    partner: input.partner,
    manifest_download_url:
      input.order.status === "APPROVED"
        ? `/api/orders/${input.order.id}/manifest`
        : null,
  };
}
