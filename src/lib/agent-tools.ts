import {
  estimateNetValuation,
  evaluateBatteryGrade,
  type Chemistry,
  type OfftakerPartner,
  type PartnerOption,
  type Pathway,
} from "@/lib/agent-rules";
import { getSupabaseAdmin } from "@/lib/supabase";

export {
  CROSS_CITY_LOGISTICS_FEE_IDR,
  PATHWAY_LABELS,
  estimateNetValuation,
  evaluateBatteryGrade,
} from "@/lib/agent-rules";
export type {
  BatteryGradeInput,
  BatteryGradeResult,
  Chemistry,
  OfftakerPartner,
  PartnerOption,
  Pathway,
  PhysicalStatus,
} from "@/lib/agent-rules";

const PARTNER_COLUMNS =
  "id,name,partner_type,accepted_chemistry,city,rate_per_kwh_idr,logistics_base_fee_idr,webhook_endpoint,license_note,created_at";

function mapPartner(row: Record<string, unknown>): OfftakerPartner {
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
    license_note:
      typeof row.license_note === "string" ? row.license_note : undefined,
    created_at:
      typeof row.created_at === "string" ? row.created_at : undefined,
  };
}

/**
 * Tool 2: real Supabase query. Only partners for the selected pathway that
 * accept the battery chemistry are returned.
 */
export async function queryOfftakerPartners(input: {
  pathway: Pathway;
  chemistry: Chemistry;
}): Promise<OfftakerPartner[]> {
  const supabase = getSupabaseAdmin();
  const { data, error } = await supabase
    .from("offtaker_partners")
    .select(PARTNER_COLUMNS)
    .eq("partner_type", input.pathway)
    .contains("accepted_chemistry", [input.chemistry])
    .order("rate_per_kwh_idr", { ascending: false });

  if (error) {
    throw new Error(`Gagal membaca mitra dari Supabase: ${error.message}`);
  }

  return (data ?? []).map((row) =>
    mapPartner(row as Record<string, unknown>),
  );
}

export async function listOfftakerPartners(filters: {
  partnerType?: Pathway;
  chemistry?: Chemistry;
}): Promise<OfftakerPartner[]> {
  const supabase = getSupabaseAdmin();
  let query = supabase
    .from("offtaker_partners")
    .select(PARTNER_COLUMNS)
    .order("partner_type", { ascending: true })
    .order("rate_per_kwh_idr", { ascending: false });

  if (filters.partnerType) {
    query = query.eq("partner_type", filters.partnerType);
  }
  if (filters.chemistry) {
    query = query.contains("accepted_chemistry", [filters.chemistry]);
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Gagal membaca mitra dari Supabase: ${error.message}`);
  }

  return (data ?? []).map((row) =>
    mapPartner(row as Record<string, unknown>),
  );
}

/** Convenience wrapper used by the deterministic fallback. */
export async function runValuationForPartners(input: {
  capacity_kwh: number;
  soh_pct: number;
  workshop_city: string;
  partners: OfftakerPartner[];
}): Promise<PartnerOption[]> {
  return estimateNetValuation(input);
}

export { evaluateBatteryGrade as evaluate_battery_grade };
export { queryOfftakerPartners as query_offtaker_partners };
export { estimateNetValuation as estimate_net_valuation };
