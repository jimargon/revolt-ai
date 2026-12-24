"use client";

import { useState } from "react";
import { Leaf, SlidersHorizontal, TrendingUp } from "lucide-react";

interface WhatIfSimulatorProps {
  capacityKwh: number;
  physicalStatus: "NORMAL" | "LOCAL_MODULE_ISSUE" | "SWELLING_OR_LEAK";
  onApplySoh: (soh: number) => void;
}

function estimateSimulatedOutcome(
  soh: number,
  capacityKwh: number,
  physicalStatus: "NORMAL" | "LOCAL_MODULE_ISSUE" | "SWELLING_OR_LEAK"
) {
  if (physicalStatus === "SWELLING_OR_LEAK" || soh < 55) {
    const gross = Math.round(capacityKwh * 180000 * (soh / 100));
    const net = gross - 1200000;
    return {
      pathway: "RECYCLE_B3",
      label: "Recycle B3 (Karantina & Ekstraksi Material)",
      netIdr: net,
      co2SavedKg: Math.round(capacityKwh * 18),
      color: "text-rose-600",
      badge: "bg-rose-50 border-rose-200 text-rose-700",
    };
  }
  if (physicalStatus === "LOCAL_MODULE_ISSUE" && soh >= 55 && soh < 70) {
    const gross = Math.round(capacityKwh * 580000 * (soh / 100));
    const net = gross - 600000;
    return {
      pathway: "REFURBISH",
      label: "Refurbish Modul (Penggantian Sel Lokal)",
      netIdr: net,
      co2SavedKg: Math.round(capacityKwh * 52),
      color: "text-sky-600",
      badge: "bg-sky-50 border-sky-200 text-sky-700",
    };
  }
  const gross = Math.round(capacityKwh * 520000 * (soh / 100));
  const net = gross - 750000;
  return {
    pathway: soh >= 70 ? "EV_OR_BESS" : "SECOND_LIFE_BESS",
    label:
      soh >= 70
        ? "Masih Layak EV / Opsi Second-Life BESS"
        : "Second-Life BESS (Penyimpanan Energi PLTS)",
    netIdr: net,
    co2SavedKg: Math.round(capacityKwh * 65),
    color: "text-emerald-600",
    badge: "bg-emerald-50 border-emerald-200 text-emerald-700",
  };
}

export function WhatIfSimulator({
  capacityKwh,
  physicalStatus,
  onApplySoh,
}: WhatIfSimulatorProps) {
  const [simSoh, setSimSoh] = useState(64);
  const outcome = estimateSimulatedOutcome(simSoh, capacityKwh, physicalStatus);

  return (
    <div className="rounded-2xl bg-white border border-slate-200/90 p-5 space-y-3.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-sky-600" />
          <h3 className="text-sm font-semibold text-slate-900">
            Simulator &ldquo;What-If&rdquo; Titik Potong SoH &amp; Nilai Ekonomi
          </h3>
        </div>
        <button
          type="button"
          onClick={() => onApplySoh(simSoh)}
          className="rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 transition cursor-pointer"
        >
          Terapkan SoH {simSoh}% ke Form
        </button>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between text-[10px] font-mono text-slate-500">
          <span>0% (B3)</span>
          <span>55% (Batas Second-Life)</span>
          <span>70% (Batas EV)</span>
          <span>100%</span>
        </div>
        <div className="h-2.5 rounded-full overflow-hidden flex bg-slate-100 border border-slate-200">
          <div className="w-[55%] bg-rose-400" title="0-54%: Recycle B3" />
          <div
            className="w-[15%] bg-sky-400"
            title="55-69%: Second-Life BESS / Refurbish"
          />
          <div className="w-[30%] bg-emerald-500" title="70-100%: Layak EV" />
        </div>
        <input
          type="range"
          min={20}
          max={90}
          value={simSoh}
          onChange={(e) => setSimSoh(Number(e.target.value))}
          className="w-full accent-emerald-600 cursor-pointer"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
          <div className="text-[10px] text-slate-500 font-medium">
            Jalur Prediksi
          </div>
          <div className="mt-1">
            <span
              className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${outcome.badge}`}
            >
              {outcome.pathway}
            </span>
          </div>
          <div className="text-[11px] text-slate-700 mt-1 leading-snug">
            {outcome.label}
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
          <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1">
            <TrendingUp className="h-3 w-3 text-emerald-600" />
            Proyeksi Nilai Bersih
          </div>
          <div
            className={`text-base font-bold mt-1 tabular-nums ${outcome.color}`}
          >
            {outcome.netIdr < 0 ? "-Rp" : "Rp"}
            {Math.abs(outcome.netIdr).toLocaleString("id-ID")}
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5 tabular-nums">
            Pack {capacityKwh} kWh · SoH {simSoh}%
          </div>
        </div>

        <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
          <div className="text-[10px] text-slate-500 font-medium flex items-center gap-1">
            <Leaf className="h-3 w-3 text-emerald-600" />
            Estimasi Karbon Dicegah
          </div>
          <div className="text-base font-bold text-emerald-600 mt-1 tabular-nums">
            {outcome.co2SavedKg.toLocaleString("id-ID")} kg CO₂e
          </div>
          <div className="text-[10px] text-slate-500 mt-0.5">
            Ekonomi Sirkular EV
          </div>
        </div>
      </div>
    </div>
  );
}
