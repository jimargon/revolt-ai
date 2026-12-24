"use client";

import { CheckCircle2, CircleDashed, Loader2, Terminal } from "lucide-react";

export interface AgentTraceStep {
  step: number;
  tool: string;
  status: "idle" | "running" | "completed";
  mode?: "gemini" | "fallback";
  summary?: string;
  output?: unknown;
  started_at?: string;
  completed_at?: string;
}

interface AgentActivityLogProps {
  steps: AgentTraceStep[];
  mode?: "gemini" | "fallback" | null;
  fallbackReason?: string | null;
  running?: boolean;
}

const TOOL_DESCRIPTIONS: Record<string, string> = {
  evaluate_battery_grade:
    "Evaluasi grade teknis, jalur sirkular, dan Safety Flag B3",
  query_offtaker_partners:
    "Query nyata ke tabel offtaker_partners di Supabase",
  estimate_net_valuation:
    "Kalkulasi estimasi nilai kotor, ongkos angkut B3, & nilai bersih",
};

function formatDurationMs(startedAt?: string, completedAt?: string): string | null {
  if (!startedAt || !completedAt) return null;
  const diff = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  if (Number.isNaN(diff) || diff < 0) return null;
  return `${Math.max(1, diff)} ms`;
}

export function AgentActivityLog({
  steps,
  mode,
  fallbackReason,
  running,
}: AgentActivityLogProps) {
  return (
    <div className="rounded-2xl bg-[#131b2e] border border-[#222a3d] p-5 space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-[#4edea3]" />
          <h2 className="text-sm font-semibold text-white">
            Live Agent Activity Log
          </h2>
        </div>

        {mode === "gemini" && (
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[#4edea3]">
            Gemini 3.5 Flash Lite · Tool Calling
          </span>
        )}
        {mode === "fallback" && (
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-[#ffb95f]">
            Mode Cadangan Deterministik
          </span>
        )}
        {!mode && (
          <span className="text-[11px] text-slate-400">
            {running ? "Menjalankan agen..." : "Siap dijalankan"}
          </span>
        )}
      </div>

      {mode === "fallback" && fallbackReason && (
        <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 px-3 py-2 text-xs text-amber-200">
          <span className="font-semibold">Mode cadangan aktif:</span>{" "}
          {fallbackReason}
        </div>
      )}

      <div className="space-y-2.5">
        {steps.map((step) => {
          const duration = formatDurationMs(step.started_at, step.completed_at);
          return (
            <div
              key={step.tool}
              className={`rounded-xl border p-3.5 transition ${
                step.status === "completed"
                  ? "bg-emerald-500/5 border-emerald-500/30"
                  : step.status === "running"
                    ? "bg-sky-500/10 border-sky-500/35"
                    : "bg-[#0b1326] border-[#222a3d]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {step.status === "completed" ? (
                    <CheckCircle2 className="h-4 w-4 text-[#4edea3] shrink-0" />
                  ) : step.status === "running" ? (
                    <Loader2 className="h-4 w-4 text-[#89ceff] animate-spin shrink-0" />
                  ) : (
                    <CircleDashed className="h-4 w-4 text-slate-600 shrink-0" />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-white">
                      Langkah {step.step}:{" "}
                      <code className="text-[#4edea3] font-mono">
                        {step.tool}
                      </code>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      {TOOL_DESCRIPTIONS[step.tool] || step.tool}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {duration && step.status === "completed" && (
                    <span className="font-mono text-[10px] text-slate-400 bg-[#060e20] border border-[#222a3d] px-2 py-0.5 rounded-md tabular-nums">
                      {duration}
                    </span>
                  )}
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      step.status === "completed"
                        ? "bg-emerald-500/15 text-[#4edea3]"
                        : step.status === "running"
                          ? "bg-sky-500/15 text-[#89ceff]"
                          : "bg-[#171f33] text-slate-500"
                    }`}
                  >
                    {step.status === "completed"
                      ? "Selesai"
                      : step.status === "running"
                        ? "Berjalan"
                        : "Menunggu"}
                  </span>
                </div>
              </div>

              {step.summary && (
                <p className="mt-2 text-xs text-slate-300 leading-relaxed pl-6">
                  {step.summary}
                </p>
              )}

              {step.output !== undefined && (
                <details className="mt-2 pl-6">
                  <summary className="text-[11px] text-slate-400 hover:text-slate-200 cursor-pointer select-none">
                    Lihat output JSON tool
                  </summary>
                  <pre className="mt-1.5 rounded-lg bg-[#060e20] border border-[#222a3d] p-2.5 text-[11px] font-mono text-slate-300 overflow-x-auto max-h-44">
                    {JSON.stringify(step.output, null, 2)}
                  </pre>
                </details>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
