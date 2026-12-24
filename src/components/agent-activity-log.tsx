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
    <div className="rounded-2xl bg-white border border-slate-200/90 p-5 space-y-3.5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Terminal className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-semibold text-slate-900">
            Live Agent Activity Log
          </h2>
        </div>

        {mode === "gemini" && (
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700">
            Gemini 3.5 Flash Lite · Tool Calling
          </span>
        )}
        {mode === "fallback" && (
          <span className="text-[11px] font-medium px-2.5 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700">
            Mode Cadangan Deterministik
          </span>
        )}
        {!mode && (
          <span className="text-[11px] text-slate-500">
            {running ? "Menjalankan agen..." : "Siap dijalankan"}
          </span>
        )}
      </div>

      {mode === "fallback" && fallbackReason && (
        <div className="rounded-xl bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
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
              className={`rounded-xl border p-3.5 transition-all ${
                step.status === "completed"
                  ? "bg-emerald-50/50 border-emerald-200"
                  : step.status === "running"
                    ? "bg-sky-50/70 border-sky-200"
                    : "bg-slate-50 border-slate-200/80"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {step.status === "completed" ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  ) : step.status === "running" ? (
                    <Loader2 className="h-4 w-4 text-sky-600 animate-spin shrink-0" />
                  ) : (
                    <CircleDashed className="h-4 w-4 text-slate-400 shrink-0" />
                  )}
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      Langkah {step.step}:{" "}
                      <code className="text-emerald-700 font-mono">
                        {step.tool}
                      </code>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {TOOL_DESCRIPTIONS[step.tool] || step.tool}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {duration && step.status === "completed" && (
                    <span className="font-mono text-[10px] text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded-md tabular-nums">
                      {duration}
                    </span>
                  )}
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                      step.status === "completed"
                        ? "bg-emerald-100 text-emerald-700"
                        : step.status === "running"
                          ? "bg-sky-100 text-sky-700"
                          : "bg-slate-200/70 text-slate-600"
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
                <p className="mt-2 text-xs text-slate-700 leading-relaxed pl-6">
                  {step.summary}
                </p>
              )}

              {step.output !== undefined && (
                <details className="mt-2 pl-6">
                  <summary className="text-[11px] text-slate-500 hover:text-slate-800 cursor-pointer select-none font-medium">
                    Lihat output JSON tool
                  </summary>
                  <pre className="mt-1.5 rounded-lg bg-slate-900 border border-slate-800 p-2.5 text-[11px] font-mono text-slate-100 overflow-x-auto max-h-44">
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
