"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Battery,
  Bot,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import { BatteryPackScanner } from "@/components/battery-pack-scanner";
import { WhatIfSimulator } from "@/components/what-if-simulator";
import {
  AgentActivityLog,
  type AgentTraceStep,
} from "@/components/agent-activity-log";
import { AppShell } from "@/components/app-shell";
import {
  HitlApprovalCard,
  type AnalyzeRecommendation,
  type PartnerOption,
} from "@/components/hitl-approval-card";

interface TriageFormState {
  vehicle_model: string;
  chemistry: "LFP" | "NMC";
  capacity_kwh: number;
  soh_pct: number;
  cycle_count: number;
  physical_status: "NORMAL" | "LOCAL_MODULE_ISSUE" | "SWELLING_OR_LEAK";
  workshop_city: string;
  notes: string;
}

const INITIAL_STEPS: AgentTraceStep[] = [
  { step: 1, tool: "evaluate_battery_grade", status: "idle" },
  { step: 2, tool: "query_offtaker_partners", status: "idle" },
  { step: 3, tool: "estimate_net_valuation", status: "idle" },
];

const PRESETS: Array<{
  id: string;
  label: string;
  badge: string;
  data: TriageFormState;
}> = [
  {
    id: "A",
    label: "Preset A: Second-Life BESS",
    badge: "LFP · SoH 64%",
    data: {
      vehicle_model: "Mobil EV SUV",
      chemistry: "LFP",
      capacity_kwh: 60,
      soh_pct: 64,
      cycle_count: 1450,
      physical_status: "NORMAL",
      workshop_city: "Bekasi",
      notes: "Penurunan kapasitas normal setelah pemakaian armada harian.",
    },
  },
  {
    id: "B",
    label: "Preset B: Refurbish Modul",
    badge: "NMC · SoH 68%",
    data: {
      vehicle_model: "Mobil EV Sedan",
      chemistry: "NMC",
      capacity_kwh: 50,
      soh_pct: 68,
      cycle_count: 1100,
      physical_status: "LOCAL_MODULE_ISSUE",
      workshop_city: "Bandung",
      notes: "Tegangan drop terdeteksi hanya pada 1 modul lokal (#3).",
    },
  },
  {
    id: "C",
    label: "Preset C: Recycle B3 (Safety Flag)",
    badge: "NMC · SoH 48%",
    data: {
      vehicle_model: "Mobil EV Hatchback",
      chemistry: "NMC",
      capacity_kwh: 45,
      soh_pct: 48,
      cycle_count: 2100,
      physical_status: "SWELLING_OR_LEAK",
      workshop_city: "Bogor",
      notes: "Terindikasi sel kembung dan bau elektrolit pada casing pack.",
    },
  },
];

function getBatteryGaugeInfo(
  soh: number,
  physicalStatus: TriageFormState["physical_status"]
) {
  if (physicalStatus === "SWELLING_OR_LEAK" || soh < 55) {
    return {
      zone: "Zona Bahaya B3 / Degradasi Berat",
      barColor: "bg-rose-500 shadow-[0_0_16px_rgba(244,63,94,0.6)]",
      badgeClass: "bg-rose-500/15 text-rose-300 border-rose-500/35",
      isDanger: true,
    };
  }
  if (soh >= 70) {
    return {
      zone: "Zona Layak Traksi EV (Opsional Lepas Aset)",
      barColor: "bg-[#10b981]",
      badgeClass: "bg-emerald-500/15 text-[#4edea3] border-emerald-500/35",
      isDanger: false,
    };
  }
  if (physicalStatus === "LOCAL_MODULE_ISSUE") {
    return {
      zone: "Zona Kandidat Refurbish Modul",
      barColor: "bg-[#0ea5e9]",
      badgeClass: "bg-sky-500/15 text-[#89ceff] border-sky-500/35",
      isDanger: false,
    };
  }
  return {
    zone: "Zona Second-Life BESS",
    barColor: "bg-[#10b981]",
    badgeClass: "bg-emerald-500/15 text-[#4edea3] border-emerald-500/35",
    isDanger: false,
  };
}

export default function TriagePage() {
  const router = useRouter();
  const [form, setForm] = useState<TriageFormState>(PRESETS[0].data);
  const [activePresetId, setActivePresetId] = useState<string>("A");
  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<AgentTraceStep[]>(INITIAL_STEPS);
  const [agentMode, setAgentMode] = useState<"gemini" | "fallback" | null>(null);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hitlData, setHitlData] = useState<{
    orderId: string;
    recommendation: AnalyzeRecommendation;
    modelSummary: string;
    partnerOptions: PartnerOption[];
  } | null>(null);

  const gauge = getBatteryGaugeInfo(form.soh_pct, form.physical_status);
  const clampedSoh = Math.max(0, Math.min(100, Number(form.soh_pct) || 0));

  function applyPreset(id: string, presetData: TriageFormState) {
    setActivePresetId(id);
    setForm(presetData);
    setError(null);
  }

  async function handleRunAgent(e: React.FormEvent) {
    e.preventDefault();
    setRunning(true);
    setError(null);
    setHitlData(null);
    setAgentMode(null);
    setFallbackReason(null);
    setSteps(
      INITIAL_STEPS.map((s, idx) => ({
        ...s,
        status: idx === 0 ? "running" : "idle",
      }))
    );

    try {
      const response = await fetch("/api/agent/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });

      if (response.status === 401) {
        router.push("/login");
        return;
      }

      const json = await response.json();
      if (!response.ok || !json.ok) {
        const detailMsg = json?.error?.details?.[0]?.message;
        throw new Error(
          detailMsg ||
            json?.error?.message ||
            "Gagal menjalankan agen ReVolt AI."
        );
      }

      const data = json.data;
      setAgentMode(data.mode || "gemini");
      setFallbackReason(data.fallback_reason || null);

      const trace: AgentTraceStep[] = (
        data.agent_trace ||
        data.agent_log ||
        []
      ).map((item: AgentTraceStep, idx: number) => ({
        step: item.step ?? idx + 1,
        tool: item.tool,
        status: "completed",
        mode: item.mode,
        summary: item.summary,
        output: item.output,
        started_at: item.started_at,
        completed_at: item.completed_at,
      }));

      // Staggered reveal so task decomposition is visually clear
      if (trace.length > 0) {
        for (let i = 0; i < trace.length; i++) {
          await new Promise((r) => setTimeout(r, 220));
          setSteps(
            trace.map((t, idx) =>
              idx <= i
                ? t
                : {
                    ...t,
                    status: idx === i + 1 ? "running" : "idle",
                    summary: undefined,
                    output: undefined,
                  }
            )
          );
        }
      } else {
        setSteps(INITIAL_STEPS);
      }

      setHitlData({
        orderId: data.order.id,
        recommendation: data.recommendation,
        modelSummary: data.model_summary || "",
        partnerOptions: data.partner_options || [],
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan saat menjalankan agen."
      );
      setSteps(INITIAL_STEPS);
    } finally {
      setRunning(false);
    }
  }

  const currentStage = hitlData ? 3 : running ? 2 : 1;

  return (
    <AppShell>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            Triage Baterai EV &amp; Gerbang HITL
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            Evaluasi otonom 3-tool agen AI dengan kendali persetujuan teknisi
            manusia.
          </p>
        </div>

        {/* 4-Step Workflow Stepper (Stitch) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
          {[
            { num: 1, label: "1. Input Diagnostik" },
            { num: 2, label: "2. Analisis Otonom AI" },
            { num: 3, label: "3. Keputusan Teknisi (HITL)" },
            { num: 4, label: "4. Manifest & Webhook" },
          ].map((item) => {
            const isDone = currentStage > item.num;
            const isActive = currentStage === item.num;
            return (
              <div
                key={item.num}
                className={`rounded-xl border px-3 py-2.5 flex items-center gap-2 text-xs font-medium transition ${
                  isDone
                    ? "bg-emerald-500/10 border-emerald-500/35 text-[#4edea3]"
                    : isActive && item.num === 3
                      ? "bg-amber-500/15 border-amber-500/45 text-[#ffb95f]"
                      : isActive
                        ? "bg-sky-500/10 border-sky-500/35 text-[#89ceff]"
                        : "bg-[#131b2e] border-[#222a3d] text-slate-500"
                }`}
              >
                {isDone ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                ) : (
                  <span className="h-2 w-2 rounded-full bg-current shrink-0" />
                )}
                <span className="truncate">{item.label}</span>
              </div>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left Column: Diagnostic Form + Battery Health Gauge */}
          <div className="lg:col-span-5 rounded-2xl bg-[#131b2e] border border-[#222a3d] p-5 space-y-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1.5">
                <Zap className="h-3.5 w-3.5 text-[#ffb95f]" />
                3 Preset Uji Cepat
              </div>
              <div className="grid grid-cols-1 gap-2">
                {PRESETS.map((preset) => {
                  const isActive = activePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      disabled={running}
                      onClick={() => applyPreset(preset.id, preset.data)}
                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition cursor-pointer disabled:opacity-50 ${
                        isActive
                          ? "bg-[#171f33] border-[#10b981]/50"
                          : "bg-[#060e20] hover:bg-[#171f33] border-[#222a3d]"
                      }`}
                    >
                      <span className="text-xs font-medium text-white">
                        {preset.label}
                      </span>
                      <span className="text-[10px] font-semibold text-[#4edea3] bg-emerald-500/10 border border-emerald-500/25 px-2 py-0.5 rounded-full tabular-nums">
                        {preset.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 12-Module Interactive Battery Pack Scanner */}
            <BatteryPackScanner
              chemistry={form.chemistry}
              capacityKwh={form.capacity_kwh}
              sohPct={form.soh_pct}
              physicalStatus={form.physical_status}
              scanning={running}
            />

            {/* Dynamic Battery Health Gauge */}
            <div className="rounded-xl bg-[#060e20] border border-[#222a3d] p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-semibold text-white">
                  {gauge.isDanger ? (
                    <ShieldAlert className="h-4 w-4 text-rose-400" />
                  ) : (
                    <Battery className="h-4 w-4 text-[#4edea3]" />
                  )}
                  <span>Battery Health Gauge</span>
                </div>
                <span className="font-mono text-sm font-bold text-white tabular-nums">
                  {clampedSoh}% SoH
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[#171f33] overflow-hidden">
                <div
                  className={`h-full transition-all duration-300 ${gauge.barColor}`}
                  style={{ width: `${clampedSoh}%` }}
                />
              </div>
              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[10px] font-semibold ${gauge.badgeClass}`}
                >
                  {gauge.zone}
                </span>
                <span className="text-[10px] font-mono text-slate-400">
                  {form.chemistry} · {form.capacity_kwh} kWh
                </span>
              </div>
            </div>

            <form
              onSubmit={handleRunAgent}
              className="space-y-3 pt-2 border-t border-[#222a3d]"
            >
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Model Mobil Listrik
                </label>
                <input
                  type="text"
                  required
                  value={form.vehicle_model}
                  onChange={(e) =>
                    setForm({ ...form, vehicle_model: e.target.value })
                  }
                  className="w-full rounded-lg bg-[#060e20] border border-[#222a3d] px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#0ea5e9]/60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Kimia Baterai
                  </label>
                  <select
                    value={form.chemistry}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        chemistry: e.target.value as "LFP" | "NMC",
                      })
                    }
                    className="w-full rounded-lg bg-[#060e20] border border-[#222a3d] px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#0ea5e9]/60"
                  >
                    <option value="LFP">LFP</option>
                    <option value="NMC">NMC</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Kapasitas Pack (kWh)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    required
                    value={form.capacity_kwh}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        capacity_kwh: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg bg-[#060e20] border border-[#222a3d] px-3 py-2 text-xs text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0ea5e9]/60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    State of Health (SoH %)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="100"
                    required
                    value={form.soh_pct}
                    onChange={(e) =>
                      setForm({ ...form, soh_pct: Number(e.target.value) })
                    }
                    className="w-full rounded-lg bg-[#060e20] border border-[#222a3d] px-3 py-2 text-xs text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0ea5e9]/60"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Jumlah Siklus
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={form.cycle_count}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        cycle_count: Number(e.target.value),
                      })
                    }
                    className="w-full rounded-lg bg-[#060e20] border border-[#222a3d] px-3 py-2 text-xs text-white tabular-nums focus:outline-none focus:ring-2 focus:ring-[#0ea5e9]/60"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Kondisi Fisik
                  </label>
                  <select
                    value={form.physical_status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        physical_status: e.target.value as
                          | "NORMAL"
                          | "LOCAL_MODULE_ISSUE"
                          | "SWELLING_OR_LEAK",
                      })
                    }
                    className="w-full rounded-lg bg-[#060e20] border border-[#222a3d] px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#0ea5e9]/60"
                  >
                    <option value="NORMAL">Normal</option>
                    <option value="LOCAL_MODULE_ISSUE">
                      Kerusakan Modul Lokal
                    </option>
                    <option value="SWELLING_OR_LEAK">
                      Kembung / Bocor / Risiko Termal
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Lokasi Bengkel
                  </label>
                  <select
                    value={form.workshop_city}
                    onChange={(e) =>
                      setForm({ ...form, workshop_city: e.target.value })
                    }
                    className="w-full rounded-lg bg-[#060e20] border border-[#222a3d] px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#0ea5e9]/60"
                  >
                    <option value="Bekasi">Bekasi</option>
                    <option value="Bandung">Bandung</option>
                    <option value="Bogor">Bogor</option>
                    <option value="Jakarta">Jakarta</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">
                  Catatan Tambahan Teknisi
                </label>
                <textarea
                  rows={2}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  className="w-full rounded-lg bg-[#060e20] border border-[#222a3d] px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-[#0ea5e9]/60"
                />
              </div>

              <button
                type="submit"
                disabled={running}
                className="w-full rounded-xl bg-[#10b981] hover:bg-[#4edea3] disabled:opacity-60 text-[#020617] font-semibold py-2.5 text-xs transition flex items-center justify-center gap-2 cursor-pointer"
              >
                {running ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Agen ReVolt AI Sedang Bekerja...
                  </>
                ) : (
                  <>
                    <Bot className="h-4 w-4" />
                    Jalankan Agen ReVolt AI
                  </>
                )}
              </button>
            </form>
          </div>

          {/* Right Column: Live Agent Log & HITL Gate */}
          <div className="lg:col-span-7 space-y-4">
            <WhatIfSimulator
              capacityKwh={form.capacity_kwh}
              physicalStatus={form.physical_status}
              onApplySoh={(soh) => setForm((prev) => ({ ...prev, soh_pct: soh }))}
            />

            <AgentActivityLog
              steps={steps}
              mode={agentMode}
              fallbackReason={fallbackReason}
              running={running}
            />

            {error && (
              <div className="rounded-2xl bg-rose-500/10 border border-rose-500/35 p-4 flex items-start gap-2.5 text-xs text-rose-200">
                <AlertTriangle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold">Gagal Menjalankan Agen</div>
                  <p className="mt-0.5 text-rose-200/90">{error}</p>
                </div>
              </div>
            )}

            {hitlData ? (
              <HitlApprovalCard
                orderId={hitlData.orderId}
                recommendation={hitlData.recommendation}
                modelSummary={hitlData.modelSummary}
                partnerOptions={hitlData.partnerOptions}
              />
            ) : (
              !running && (
                <div className="rounded-2xl bg-[#131b2e]/60 border border-dashed border-[#222a3d] p-6 text-center space-y-1.5">
                  <Sparkles className="h-5 w-5 text-slate-500 mx-auto" />
                  <div className="text-xs font-medium text-slate-300">
                    Kartu Gerbang HITL akan muncul otomatis di sini
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Agen akan berhenti otomatis di status PENDING_APPROVAL hingga
                    teknisi menekan Setujui atau Tolak.
                  </p>
                </div>
              )
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}

