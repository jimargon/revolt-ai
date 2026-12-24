"use client";

import { MapPin, Navigation } from "lucide-react";

interface CorridorMapProps {
  secondLifeCount: number;
  refurbishCount: number;
  recycleCount: number;
}

const HUBS = [
  {
    city: "Jakarta",
    x: 90,
    y: 55,
    role: "PLTS / BESS Hub",
    color: "#059669",
  },
  {
    city: "Bekasi",
    x: 205,
    y: 62,
    role: "BESS & Refurbish Hub",
    color: "#059669",
  },
  {
    city: "Bogor",
    x: 130,
    y: 132,
    role: "Fasilitas Recycle B3",
    color: "#e11d48",
  },
  {
    city: "Bandung",
    x: 295,
    y: 145,
    role: "Sentra Rekondisi Sel",
    color: "#0284c7",
  },
];

export function CorridorMap({
  secondLifeCount,
  refurbishCount,
  recycleCount,
}: CorridorMapProps) {
  return (
    <div className="rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col justify-between space-y-3 shadow-xs h-full">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Navigation className="h-4 w-4 text-emerald-600" />
          <h2 className="text-sm font-semibold text-slate-900">
            Koridor Logistik Sirkular
          </h2>
        </div>
        <span className="text-[10px] font-mono text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full">
          Jabodetabek – Bandung
        </span>
      </div>

      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 relative overflow-hidden">
        <svg
          viewBox="0 0 380 185"
          className="w-full h-44"
          role="img"
          aria-label="Peta koridor logistik baterai EV Jabodetabek Bandung"
        >
          <defs>
            <pattern
              id="grid-light"
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="#e2e8f0"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="380" height="185" fill="url(#grid-light)" />

          <line
            x1="90"
            y1="55"
            x2="205"
            y2="62"
            stroke="#10b981"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeOpacity="0.8"
          />
          <line
            x1="205"
            y1="62"
            x2="295"
            y2="145"
            stroke="#0ea5e9"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeOpacity="0.8"
          />
          <line
            x1="90"
            y1="55"
            x2="130"
            y2="132"
            stroke="#f43f5e"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeOpacity="0.8"
          />
          <line
            x1="205"
            y1="62"
            x2="130"
            y2="132"
            stroke="#f43f5e"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            strokeOpacity="0.55"
          />

          {HUBS.map((hub) => (
            <g key={hub.city}>
              <circle
                cx={hub.x}
                cy={hub.y}
                r="14"
                fill={hub.color}
                fillOpacity="0.14"
              />
              <circle cx={hub.x} cy={hub.y} r="5.5" fill={hub.color} />
              <text
                x={hub.x + 10}
                y={hub.y - 4}
                fill="#0f172a"
                fontSize="11"
                fontWeight="700"
              >
                {hub.city}
              </text>
              <text
                x={hub.x + 10}
                y={hub.y + 9}
                fill="#64748b"
                fontSize="8.5"
              >
                {hub.role}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums">
        <div className="rounded-lg bg-emerald-50 border border-emerald-200/80 px-2.5 py-1.5 flex items-center justify-between">
          <span className="text-emerald-800 flex items-center gap-1">
            <MapPin className="h-3 w-3 text-emerald-600" />
            BESS
          </span>
          <span className="font-bold text-emerald-700">{secondLifeCount}</span>
        </div>
        <div className="rounded-lg bg-sky-50 border border-sky-200/80 px-2.5 py-1.5 flex items-center justify-between">
          <span className="text-sky-800 flex items-center gap-1">
            <MapPin className="h-3 w-3 text-sky-600" />
            Refurbish
          </span>
          <span className="font-bold text-sky-700">{refurbishCount}</span>
        </div>
        <div className="rounded-lg bg-rose-50 border border-rose-200/80 px-2.5 py-1.5 flex items-center justify-between">
          <span className="text-rose-800 flex items-center gap-1">
            <MapPin className="h-3 w-3 text-rose-600" />
            B3
          </span>
          <span className="font-bold text-rose-700">{recycleCount}</span>
        </div>
      </div>
    </div>
  );
}
