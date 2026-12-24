"use client";

import { AlertTriangle, Cpu, ShieldAlert, Thermometer, Zap } from "lucide-react";

interface BatteryPackScannerProps {
  chemistry: "LFP" | "NMC";
  capacityKwh: number;
  sohPct: number;
  physicalStatus: "NORMAL" | "LOCAL_MODULE_ISSUE" | "SWELLING_OR_LEAK";
  scanning?: boolean;
}

export function BatteryPackScanner({
  chemistry,
  capacityKwh,
  sohPct,
  physicalStatus,
  scanning = false,
}: BatteryPackScannerProps) {
  const baseVoltage = chemistry === "LFP" ? 3.28 : 3.68;
  const isDanger = physicalStatus === "SWELLING_OR_LEAK" || sohPct < 55;
  const isLocalIssue = physicalStatus === "LOCAL_MODULE_ISSUE" && !isDanger;

  const modules = Array.from({ length: 12 }, (_, idx) => {
    const id = idx + 1;
    let state: "healthy" | "degraded" | "critical" = "healthy";
    let voltage = baseVoltage;
    let temp = 29 + (idx % 3);

    if (physicalStatus === "SWELLING_OR_LEAK") {
      if (id === 4 || id === 7 || id === 8) {
        state = "critical";
        voltage = Number((baseVoltage - 0.85).toFixed(2));
        temp = 51 + (idx % 4);
      } else if (id === 3 || id === 9) {
        state = "degraded";
        voltage = Number((baseVoltage - 0.32).toFixed(2));
        temp = 39;
      }
    } else if (physicalStatus === "LOCAL_MODULE_ISSUE") {
      if (id === 3) {
        state = "degraded";
        voltage = Number((baseVoltage - 0.45).toFixed(2));
        temp = 36;
      }
    } else if (sohPct < 55) {
      if (id % 3 === 0) {
        state = "critical";
        voltage = Number((baseVoltage - 0.55).toFixed(2));
        temp = 41;
      } else {
        state = "degraded";
        voltage = Number((baseVoltage - 0.25).toFixed(2));
        temp = 34;
      }
    }

    return { id, state, voltage, temp };
  });

  const avgTemp = Math.round(
    modules.reduce((acc, m) => acc + m.temp, 0) / modules.length
  );

  return (
    <div className="rounded-2xl bg-slate-50/90 border border-slate-200/90 p-4 space-y-3 relative overflow-hidden">
      {scanning && (
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-r from-transparent via-sky-400/15 to-transparent animate-pulse" />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 relative z-10">
        <div className="flex items-center gap-2">
          <div
            className={`h-7 w-7 rounded-lg flex items-center justify-center border ${
              isDanger
                ? "bg-rose-50 border-rose-200 text-rose-600"
                : isLocalIssue
                  ? "bg-sky-50 border-sky-200 text-sky-600"
                  : "bg-emerald-50 border-emerald-200 text-emerald-600"
            }`}
          >
            {isDanger ? (
              <ShieldAlert className="h-4 w-4" />
            ) : (
              <Cpu className="h-4 w-4" />
            )}
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-900">
              {scanning
                ? "Memindai 12 Modul Sel Pack..."
                : "Telemetry Pack Baterai (12 Modul)"}
            </div>
            <div className="text-[10px] font-mono text-slate-500">
              {chemistry} · {capacityKwh} kWh · SoH {sohPct}%
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 text-[10px] font-mono">
          <span className="inline-flex items-center gap-1 rounded-md bg-white border border-slate-200 px-2 py-0.5 text-slate-700 tabular-nums shadow-2xs">
            <Thermometer className="h-3 w-3 text-amber-500" />
            {avgTemp}°C
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-white border border-slate-200 px-2 py-0.5 text-slate-700 tabular-nums shadow-2xs">
            <Zap className="h-3 w-3 text-emerald-600" />
            {baseVoltage}V/sel
          </span>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-2 relative z-10">
        {modules.map((m) => {
          const style =
            m.state === "critical"
              ? "bg-rose-50 border-rose-300 text-rose-900 shadow-xs"
              : m.state === "degraded"
                ? "bg-sky-50 border-sky-300 text-sky-900"
                : "bg-white border-emerald-200 text-slate-900";
          return (
            <div
              key={m.id}
              className={`rounded-xl border p-2 transition-all hover:-translate-y-0.5 ${style} ${
                scanning ? "animate-pulse" : ""
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-mono font-semibold text-slate-500">
                <span>M{String(m.id).padStart(2, "0")}</span>
                {m.state === "critical" && (
                  <AlertTriangle className="h-2.5 w-2.5 text-rose-600" />
                )}
              </div>
              <div className="text-[11px] font-mono font-bold mt-0.5 tabular-nums text-slate-900">
                {m.voltage}V
              </div>
              <div className="text-[9px] font-mono text-slate-500 tabular-nums">
                {m.temp}°C
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5 relative z-10">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-emerald-500" /> Normal
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-sky-500" /> Drop Lokal
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-500" /> Kritis B3
          </span>
        </div>
        <span className="font-mono text-slate-400">SIMULASI BMS</span>
      </div>
    </div>
  );
}
