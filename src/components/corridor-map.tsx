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
    color: "#10b981",
  },
  {
    city: "Bekasi",
    x: 205,
    y: 62,
    role: "BESS & Refurbish Hub",
    color: "#10b981",
  },
  {
    city: "Bogor",
    x: 130,
    y: 132,
    role: "Fasilitas Recycle B3",
    color: "#f43f5e",
  },
  {
    city: "Bandung",
    x: 295,
    y: 145,
    role: "Sentra Rekondisi Sel",
    color: "#0ea5e9",
  },
];

export function CorridorMap({
  secondLifeCount,
  refurbishCount,
  recycleCount,
}: CorridorMapProps) {
  return (
    <div className="rounded-2xl bg-[#131b2e] border border-[#222a3d] p-5 flex flex-col justify-between space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Navigation className="h-4 w-4 text-[#4edea3]" />
          <h2 className="text-sm font-semibold text-white">
            Peta Koridor Logistik Sirkular &amp; B3
          </h2>
        </div>
        <span className="text-[10px] font-mono text-slate-400 bg-[#060e20] border border-[#222a3d] px-2 py-0.5 rounded-full">
          Jabodetabek – Bandung
        </span>
      </div>

      <div className="rounded-xl bg-[#060e20] border border-[#222a3d] p-3 relative overflow-hidden">
        <svg
          viewBox="0 0 380 185"
          className="w-full h-44"
          role="img"
          aria-label="Peta koridor logistik baterai EV Jabodetabek Bandung"
        >
          {/* Subtle grid */}
          <defs>
            <pattern
              id="grid"
              width="24"
              height="24"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="#171f33"
                strokeWidth="1"
              />
            </pattern>
          </defs>
          <rect width="380" height="185" fill="url(#grid)" />

          {/* Corridor connection lines */}
          <line
            x1="90"
            y1="55"
            x2="205"
            y2="62"
            stroke="#10b981"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeOpacity="0.65"
          />
          <line
            x1="205"
            y1="62"
            x2="295"
            y2="145"
            stroke="#0ea5e9"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeOpacity="0.65"
          />
          <line
            x1="90"
            y1="55"
            x2="130"
            y2="132"
            stroke="#f43f5e"
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeOpacity="0.65"
          />
          <line
            x1="205"
            y1="62"
            x2="130"
            y2="132"
            stroke="#f43f5e"
            strokeWidth="1.5"
            strokeDasharray="4 4"
            strokeOpacity="0.45"
          />

          {/* Hub nodes */}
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
                fill="#ffffff"
                fontSize="11"
                fontWeight="600"
              >
                {hub.city}
              </text>
              <text
                x={hub.x + 10}
                y={hub.y + 9}
                fill="#94a3b8"
                fontSize="8.5"
              >
                {hub.role}
              </text>
            </g>
          ))}
        </svg>
      </div>

      <div className="grid grid-cols-3 gap-2 text-[11px] tabular-nums">
        <div className="rounded-lg bg-[#060e20] border border-[#222a3d] px-2.5 py-1.5 flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1">
            <MapPin className="h-3 w-3 text-[#4edea3]" />
            BESS
          </span>
          <span className="font-bold text-[#4edea3]">{secondLifeCount}</span>
        </div>
        <div className="rounded-lg bg-[#060e20] border border-[#222a3d] px-2.5 py-1.5 flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1">
            <MapPin className="h-3 w-3 text-[#89ceff]" />
            Refurbish
          </span>
          <span className="font-bold text-[#89ceff]">{refurbishCount}</span>
        </div>
        <div className="rounded-lg bg-[#060e20] border border-[#222a3d] px-2.5 py-1.5 flex items-center justify-between">
          <span className="text-slate-400 flex items-center gap-1">
            <MapPin className="h-3 w-3 text-rose-400" />
            B3
          </span>
          <span className="font-bold text-rose-300">{recycleCount}</span>
        </div>
      </div>
    </div>
  );
}
