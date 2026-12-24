import assert from "node:assert/strict";
import {
  estimateNetValuation,
  evaluateBatteryGrade,
  type OfftakerPartner,
} from "../src/lib/agent-rules.ts";

function grade(
  physical_status: "NORMAL" | "LOCAL_MODULE_ISSUE" | "SWELLING_OR_LEAK",
  soh_pct: number,
) {
  return evaluateBatteryGrade({
    physical_status,
    soh_pct,
    cycle_count: 1200,
    chemistry: "LFP",
  });
}

// Swelling/leak always blocks second-life and refurbish, at any SoH.
for (const soh of [0, 48, 54, 55, 70, 100]) {
  const result = grade("SWELLING_OR_LEAK", soh);
  assert.equal(result.pathway, "RECYCLE_B3");
  assert.equal(result.safety_flag, true);
  assert.match(result.risk_note, /dikarantina dan diisolasi/);
}

// Local module issue boundary at 55%.
assert.equal(grade("LOCAL_MODULE_ISSUE", 54).pathway, "RECYCLE_B3");
assert.equal(grade("LOCAL_MODULE_ISSUE", 54).safety_flag, true);
assert.equal(grade("LOCAL_MODULE_ISSUE", 55).pathway, "REFURBISH");
assert.equal(grade("LOCAL_MODULE_ISSUE", 55).safety_flag, false);
assert.match(
  grade("LOCAL_MODULE_ISSUE", 70).reasoning_summary,
  /masih berpotensi layak EV setelah modul bermasalah diperbaiki/,
);

// Normal physical condition boundary at 55%.
assert.equal(grade("NORMAL", 54).pathway, "RECYCLE_B3");
assert.equal(grade("NORMAL", 54).safety_flag, true);
assert.equal(grade("NORMAL", 55).pathway, "SECOND_LIFE_BESS");
assert.equal(grade("NORMAL", 55).safety_flag, false);
assert.match(
  grade("NORMAL", 70).reasoning_summary,
  /masih berpotensi layak EV dan BESS hanya menjadi opsi/,
);

// Valuation: gross, same-city logistics, cross-city surcharge, sorting.
const partners: OfftakerPartner[] = [
  {
    id: "partner-jakarta",
    name: "PT Energi Mandiri PLTS (Sintetis)",
    partner_type: "SECOND_LIFE_BESS",
    accepted_chemistry: ["LFP", "NMC"],
    city: "Jakarta",
    rate_per_kwh_idr: 480_000,
    logistics_base_fee_idr: 900_000,
    webhook_endpoint: "https://example.invalid/webhooks/energi-mandiri-plts",
  },
  {
    id: "partner-bekasi",
    name: "PT Surya Daya BESS (Sintetis)",
    partner_type: "SECOND_LIFE_BESS",
    accepted_chemistry: ["LFP", "NMC"],
    city: "Bekasi",
    rate_per_kwh_idr: 520_000,
    logistics_base_fee_idr: 750_000,
    webhook_endpoint: "https://example.invalid/webhooks/surya-daya-bess",
  },
];

const options = estimateNetValuation({
  capacity_kwh: 60,
  soh_pct: 64,
  workshop_city: "Bekasi",
  partners,
});

assert.equal(options[0].partner_id, "partner-bekasi");
assert.equal(options[0].gross_value_idr, 19_968_000);
assert.equal(options[0].logistics_fee_idr, 750_000);
assert.equal(options[0].net_value_idr, 19_218_000);
assert.equal(options[0].is_recommended, true);
assert.equal(options[1].partner_id, "partner-jakarta");
assert.equal(options[1].gross_value_idr, 18_432_000);
assert.equal(options[1].logistics_fee_idr, 1_250_000);
assert.equal(options[1].net_value_idr, 17_182_000);
assert.equal(options[1].is_recommended, false);

console.log("agent-rules: semua pemeriksaan lulus");
