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
  const isLocalIssue =
    physicalStatus === "LOCAL_MODULE_ISSUE" && !isDanger;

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
    <div className="rounded-2xl bg-[#0b1326] border border-[#222a3d] p-4 space-y-3 relative overflow-hidden">
      {/* Subtle scanning sweep overlay when agent is running */}
      {scanning && (
        <div className="absolute inset-0 pointer-events-none bg-gradient-to-r from-transparent via-sky-400/15 to-transparent animate-pulse" />
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 relative z-10">
        <div className="flex items-center gap-2">
          <div
            className={`h-7 w-7 rounded-lg flex items-center justify-center border ${
              isDanger
                ? "bg-rose-500/15 border-rose-500/40 text-rose-400"
                : isLocalIssue
                  ? "bg-sky-500/15 border-sky-500/40 text-[#89ceff]"
                  : "bg-emerald-500/15 border-emerald-500/40 text-[#4edea3]"
            }`}
          >
            {isDanger ? (
              <ShieldAlert className="h-4 w-4" />
            ) : (
              <Cpu className="h-4 w-4" />
            )}
          </div>
          <div>
            <div className="text-xs font-semibold text-white">
              {scanning
                ? "Memindai 12 Modul Sel Pack..."
                : "Telemetry Pack Baterai (12 Modul)"}
            </div>
            <div className="text-[10px] font-mono text-slate-400">
              {chemistry} · {capacityKwh} kWh · SoH {sohPct}%
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-[10px] font-mono">
          <span className="inline-flex items-center gap-1 rounded-md bg-[#131b2e] border border-[#222a3d] px-2 py-0.5 text-slate-300 tabular-nums">
            <Thermometer className="h-3 w-3 text-[#ffb95f]" />
            {avgTemp}°C
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-[#131b2e] border border-[#222a3d] px-2 py-0.5 text-slate-300 tabular-nums">
            <Zap className="h-3 w-3 text-[#4edea3]" />
            {baseVoltage}V/sel
          </span>
        </div>
      </div>

      {/* 12-Module Schematic Grid */}
      <div className="grid grid-cols-4 gap-2 relative z-10">
        {modules.map((m) => {
          const style =
            m.state === "critical"
              ? "bg-rose-500/15 border-rose-500/60 text-rose-200 shadow-[0_0_14px_-3px_rgba(244,63,94,0.55)]"
              : m.state === "degraded"
                ? "bg-sky-500/15 border-sky-400/55 text-[#89ceff]"
                : "bg-emerald-500/10 border-emerald-500/30 text-[#4edea3]";
          return (
            <div
              key={m.id}
              className={`rounded-lg border p-2 transition-all ${style} ${
                scanning ? "animate-pulse" : ""
              }`}
            >
              <div className="flex items-center justify-between text-[10px] font-mono font-semibold">
                <span>M{String(m.id).padStart(2, "0")}</span>
                {m.state === "critical" && (
                  <AlertTriangle className="h-2.5 w-2.5 text-rose-400" />
                )}
              </div>
              <div className="text-[11px] font-mono font-bold mt-0.5 tabular-nums text-white">
                {m.voltage}V
              </div>
              <div className="text-[9px] font-mono opacity-80 tabular-nums">
                {m.temp}°C
              </div>
            </div>
          );
        })}
      </div>

      <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 relative z-10">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#10b981]" /> Normal
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-[#0ea5e9]" /> Drop Lokal
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-full bg-rose-500" /> Kritis B3
          </span>
        </div>
        <span className="font-mono text-slate-500">SIMULASI BMS</span>
      </div>
    </div>
  );
}
