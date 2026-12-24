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
      color: "text-rose-300",
      badge: "bg-rose-500/15 border-rose-500/40 text-rose-300",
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
      color: "text-[#89ceff]",
      badge: "bg-sky-500/15 border-sky-500/40 text-[#89ceff]",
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
    color: "text-[#4edea3]",
    badge: "bg-emerald-500/15 border-emerald-500/40 text-[#4edea3]",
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
    <div className="rounded-2xl bg-[#131b2e] border border-[#222a3d] p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[#89ceff]" />
          <h3 className="text-sm font-semibold text-white">
            Simulator &ldquo;What-If&rdquo; Titik Potong SoH &amp; Nilai Ekonomi
          </h3>
        </div>
        <button
          type="button"
          onClick={() => onApplySoh(simSoh)}
          className="rounded-lg bg-[#171f33] hover:bg-[#222a3d] border border-[#222a3d] px-2.5 py-1 text-[11px] font-medium text-[#4edea3] transition cursor-pointer"
        >
          Terapkan SoH {simSoh}% ke Form
        </button>
      </div>

      {/* Threshold Bar */}
      <div className="space-y-1.5">
        <div className="flex justify-between text-[10px] font-mono text-slate-400">
          <span>0% (B3)</span>
          <span>55% (Batas Second-Life)</span>
          <span>70% (Batas EV)</span>
          <span>100%</span>
        </div>
        <div className="h-2.5 rounded-full overflow-hidden flex bg-[#060e20] border border-[#222a3d]">
          <div className="w-[55%] bg-rose-500/70" title="0-54%: Recycle B3" />
          <div
            className="w-[15%] bg-[#0ea5e9]/80"
            title="55-69%: Second-Life BESS / Refurbish"
          />
          <div className="w-[30%] bg-[#10b981]/80" title="70-100%: Layak EV" />
        </div>
        <input
          type="range"
          min={20}
          max={90}
          value={simSoh}
          onChange={(e) => setSimSoh(Number(e.target.value))}
          className="w-full accent-[#10b981] cursor-pointer"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="rounded-xl bg-[#060e20] border border-[#222a3d] p-3">
          <div className="text-[10px] text-slate-400">Jalur Prediksi</div>
          <div className="mt-1">
            <span
              className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${outcome.badge}`}
            >
              {outcome.pathway}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 mt-1 leading-snug">
            {outcome.label}
          </div>
        </div>

        <div className="rounded-xl bg-[#060e20] border border-[#222a3d] p-3">
          <div className="text-[10px] text-slate-400 flex items-center gap-1">
            <TrendingUp className="h-3 w-3 text-[#4edea3]" />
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

        <div className="rounded-xl bg-[#060e20] border border-[#222a3d] p-3">
          <div className="text-[10px] text-slate-400 flex items-center gap-1">
            <Leaf className="h-3 w-3 text-[#4edea3]" />
            Estimasi Karbon Dicegah
          </div>
          <div className="text-base font-bold text-[#4edea3] mt-1 tabular-nums">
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
