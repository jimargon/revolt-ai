/**
 * Deterministic battery routing and valuation rules.
 *
 * These rules are a competition simulation, not an official battery-safety
 * standard. They are kept free of database and framework imports so they can
 * be tested directly and reused by both Gemini tools and the fallback.
 */

export type Chemistry = "LFP" | "NMC";
export type PhysicalStatus =
  | "NORMAL"
  | "LOCAL_MODULE_ISSUE"
  | "SWELLING_OR_LEAK";
export type Pathway = "SECOND_LIFE_BESS" | "REFURBISH" | "RECYCLE_B3";

export interface BatteryGradeInput {
  soh_pct: number;
  cycle_count: number;
  chemistry: Chemistry;
  physical_status: PhysicalStatus;
}

export interface BatteryGradeResult {
  pathway: Pathway;
  grade_label: string;
  safety_flag: boolean;
  risk_note: string;
  reasoning_summary: string;
}

export interface OfftakerPartner {
  id: string;
  name: string;
  partner_type: Pathway;
  accepted_chemistry: Chemistry[];
  city: string;
  rate_per_kwh_idr: number;
  logistics_base_fee_idr: number;
  webhook_endpoint: string;
  license_note?: string;
  created_at?: string;
}

export interface PartnerOption extends OfftakerPartner {
  partner_id: string;
  gross_value_idr: number;
  logistics_fee_idr: number;
  net_value_idr: number;
  is_recommended: boolean;
}

export const PATHWAY_LABELS: Record<Pathway, string> = {
  SECOND_LIFE_BESS: "Second-Life BESS",
  REFURBISH: "Refurbish Modul",
  RECYCLE_B3: "Recycle B3",
};

export const CROSS_CITY_LOGISTICS_FEE_IDR = 350_000;

function cycleContext(cycleCount: number): string {
  if (cycleCount >= 1_800) {
    return `Jumlah siklus ${cycleCount.toLocaleString("id-ID")} tergolong tinggi, sehingga riwayat pemakaian perlu diperhatikan teknisi.`;
  }
  if (cycleCount >= 1_000) {
    return `Jumlah siklus ${cycleCount.toLocaleString("id-ID")} menunjukkan baterai sudah melalui pemakaian yang cukup panjang.`;
  }
  return `Jumlah siklus ${cycleCount.toLocaleString("id-ID")} dipakai sebagai konteks riwayat pemakaian.`;
}

export function evaluateBatteryGrade(
  input: BatteryGradeInput,
): BatteryGradeResult {
  const soh = input.soh_pct;
  const cycleNote = cycleContext(input.cycle_count);

  if (input.physical_status === "SWELLING_OR_LEAK") {
    return {
      pathway: "RECYCLE_B3",
      grade_label: "Recycle B3 — Karantina Keselamatan",
      safety_flag: true,
      risk_note:
        "Baterai wajib dikarantina dan diisolasi terlebih dahulu. Jalur second-life diblokir; setelah dinyatakan aman oleh teknisi, baterai diteruskan ke daur ulang limbah B3.",
      reasoning_summary: `Kondisi fisik kembung/bocor pada SoH ${soh}% membuat keselamatan menjadi prioritas utama. ${cycleNote} Agen memblokir second-life dan refurbish, lalu mengarahkan baterai ke karantina, isolasi, dan daur ulang limbah B3 setelah dinyatakan aman oleh teknisi.`,
    };
  }

  if (input.physical_status === "LOCAL_MODULE_ISSUE") {
    if (soh >= 55) {
      const evNote =
        soh >= 70
          ? " Pada SoH 70% ke atas, baterai masih berpotensi layak EV setelah modul bermasalah diperbaiki; teknisi dapat menolak pelepasan aset melalui gerbang HITL."
          : "";
      return {
        pathway: "REFURBISH",
        grade_label: "Refurbish Modul",
        safety_flag: false,
        risk_note:
          "Kerusakan terlokalisasi pada modul. Perbaikan hanya boleh dilakukan teknisi terlatih dengan prosedur keselamatan bengkel.",
        reasoning_summary: `SoH ${soh}% masih berada pada atau di atas ambang simulasi 55%, tetapi terdapat kerusakan modul lokal. ${cycleNote} Jalur yang paling masuk akal adalah refurbish modul sebelum baterai dinilai kembali.${evNote}`,
      };
    }

    return {
      pathway: "RECYCLE_B3",
      grade_label: "Recycle B3 — Degradasi Berat",
      safety_flag: true,
      risk_note:
        "Degradasi berat disertai kerusakan modul. Baterai harus ditangani sebagai limbah B3 oleh pihak berizin.",
      reasoning_summary: `SoH ${soh}% berada di bawah ambang simulasi 55% dan disertai kerusakan modul lokal. ${cycleNote} Kombinasi degradasi berat dan kerusakan modul membuat refurbish tidak direkomendasikan; baterai diarahkan ke daur ulang limbah B3.`,
    };
  }

  if (soh >= 55) {
    const evNote =
      soh >= 70
        ? " Pada SoH 70% ke atas, baterai masih berpotensi layak EV dan BESS hanya menjadi opsi bila bengkel tetap ingin melepas aset; teknisi dapat menolak melalui gerbang HITL."
        : "";
    return {
      pathway: "SECOND_LIFE_BESS",
      grade_label: "Second-Life BESS",
      safety_flag: false,
      risk_note:
        "Tidak ada kerusakan fisik yang dilaporkan. Pemeriksaan keselamatan akhir tetap wajib sebelum baterai dipindah atau dipakai ulang.",
      reasoning_summary: `Kondisi fisik normal dengan SoH ${soh}% berada pada atau di atas ambang simulasi 55%. ${cycleNote} Baterai direkomendasikan untuk second-life BESS, dengan keputusan akhir tetap melalui persetujuan teknisi.${evNote}`,
    };
  }

  return {
    pathway: "RECYCLE_B3",
    grade_label: "Recycle B3 — Degradasi Berat",
    safety_flag: true,
    risk_note:
      "Degradasi berat. Baterai harus ditangani sebagai limbah B3 oleh pihak berizin.",
    reasoning_summary: `Kondisi fisik normal, tetapi SoH ${soh}% berada di bawah ambang simulasi 55%. ${cycleNote} Kapasitas tersisa dinilai terlalu rendah untuk second-life dalam simulasi ini, sehingga baterai diarahkan ke daur ulang limbah B3.`,
  };
}

export function estimateNetValuation(input: {
  capacity_kwh: number;
  soh_pct: number;
  workshop_city: string;
  partners: OfftakerPartner[];
}): PartnerOption[] {
  const workshopCity = input.workshop_city.trim().toLowerCase();

  return input.partners
    .map((partner) => {
      const grossValue = Math.round(
        input.capacity_kwh * partner.rate_per_kwh_idr * (input.soh_pct / 100),
      );
      const crossCity =
        partner.city.trim().toLowerCase() !== workshopCity;
      const logisticsFee =
        partner.logistics_base_fee_idr +
        (crossCity ? CROSS_CITY_LOGISTICS_FEE_IDR : 0);

      return {
        ...partner,
        partner_id: partner.id,
        gross_value_idr: grossValue,
        logistics_fee_idr: logisticsFee,
        net_value_idr: grossValue - logisticsFee,
        is_recommended: false,
      };
    })
    .sort((left, right) => right.net_value_idr - left.net_value_idr)
    .map((option, index) => ({
      ...option,
      is_recommended: index === 0,
    }));
}
