"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  CheckCircle2,
  Clock,
  Coins,
  FileDown,
  Layers,
  Leaf,
  Loader2,
  RefreshCw,
  Search,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { CorridorMap } from "@/components/corridor-map";
import {
  HitlApprovalCard,
  type PartnerOption,
} from "@/components/hitl-approval-card";

interface OrderItem {
  id: string;
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED";
  net_value_idr: number;
  partner_id: string;
  manifest_code: string | null;
  manifest_download_url: string | null;
  approved_by: string | null;
  approved_at: string | null;
  rejection_reason: string | null;
  created_at: string;
  candidate_options_json?: PartnerOption[];
  assessment: {
    vehicle_model: string;
    chemistry: string;
    capacity_kwh: number;
    soh_pct: number;
    recommended_pathway: string;
    safety_flag: boolean;
    agent_reasoning: string;
  } | null;
  partner: {
    name: string;
    city: string;
  } | null;
}

interface SummaryData {
  total_analyzed: number;
  pending_approval: number;
  approved: number;
  rejected: number;
  total_circular_value_idr: number;
}

interface PathwayDistribution {
  SECOND_LIFE_BESS: number;
  REFURBISH: number;
  RECYCLE_B3: number;
}

function formatIdr(value: number): string {
  const prefix = value < 0 ? "-Rp" : "Rp";
  return `${prefix}${Math.abs(value).toLocaleString("id-ID")}`;
}

function statusBadge(status: OrderItem["status"]) {
  if (status === "APPROVED") {
    return (
      <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-medium text-[#4edea3]">
        Disetujui
      </span>
    );
  }
  if (status === "REJECTED") {
    return (
      <span className="inline-flex items-center rounded-full bg-rose-500/15 border border-rose-500/30 px-2.5 py-0.5 text-[11px] font-medium text-rose-300">
        Ditolak
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[11px] font-medium text-[#ffb95f]">
      Menunggu HITL
    </span>
  );
}

function pathwayLabel(pathway?: string) {
  if (pathway === "SECOND_LIFE_BESS") return "Second-Life BESS";
  if (pathway === "REFURBISH") return "Refurbish";
  if (pathway === "RECYCLE_B3") return "Recycle B3";
  return pathway || "-";
}

export default function DashboardPage() {
  const router = useRouter();
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [summary, setSummary] = useState<SummaryData | null>(null);
  const [distribution, setDistribution] = useState<PathwayDistribution | null>(
    null
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [statusFilter, setStatusFilter] = useState<
    "ALL" | "PENDING_APPROVAL" | "APPROVED" | "REJECTED"
  >("ALL");
  const [searchQuery, setSearchQuery] = useState("");

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/orders", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json?.error?.message || "Gagal memuat data dashboard.");
      } else {
        setOrders(json.data.orders || []);
        setSummary(json.data.summary || json.data.kpi || null);
        setDistribution(json.data.pathway_distribution || null);
      }
    } catch {
      setError("Koneksi gagal saat memuat dashboard.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadDashboard();
    }, 0);
    return () => clearTimeout(id);
  }, [loadDashboard]);

  const estimatedCo2SavedKg = orders
    .filter((o) => o.status === "APPROVED")
    .reduce((sum, o) => {
      const kwh = Number(o.assessment?.capacity_kwh || 0);
      const pathway = o.assessment?.recommended_pathway;
      const factor =
        pathway === "RECYCLE_B3" ? 18 : pathway === "REFURBISH" ? 52 : 65;
      return sum + Math.round(kwh * factor);
    }, 0);

  const totalPathways =
    (distribution?.SECOND_LIFE_BESS ?? 0) +
    (distribution?.REFURBISH ?? 0) +
    (distribution?.RECYCLE_B3 ?? 0);

  const filteredOrders = orders.filter((order) => {
    const matchesStatus =
      statusFilter === "ALL" || order.status === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    const matchesSearch =
      !q ||
      (order.manifest_code || "").toLowerCase().includes(q) ||
      (order.assessment?.vehicle_model || "").toLowerCase().includes(q) ||
      (order.partner?.name || "").toLowerCase().includes(q);
    return matchesStatus && matchesSearch;
  });

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">
              Mission Control — Dashboard Sirkular EV
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Pantau hasil triage agen ReVolt AI, antrean persetujuan HITL, dan
              estimasi nilai sirkular baterai EV (Data Sintetis).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadDashboard}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#131b2e] hover:bg-[#171f33] border border-[#222a3d] px-3 py-2 text-xs font-medium text-slate-300 transition cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Muat Ulang
            </button>
            <Link
              href="/triage"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#10b981] hover:bg-[#4edea3] text-[#020617] font-semibold px-4 py-2 text-xs transition"
            >
              <Activity className="h-3.5 w-3.5" />
              Mulai Triage Baru
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-3.5 text-xs text-rose-300">
            {error}
          </div>
        )}

        {/* Carbon Impact Hero Banner */}
        <div className="rounded-2xl bg-gradient-to-r from-emerald-500/15 via-[#131b2e] to-sky-500/15 border border-emerald-500/30 p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
              <Leaf className="h-5 w-5 text-[#4edea3]" />
            </div>
            <div>
              <div className="text-[11px] font-semibold text-[#4edea3] uppercase tracking-wider">
                Dampak Ekonomi Sirkular &amp; Dekarbonisasi
              </div>
              <div className="text-sm text-slate-200 mt-0.5">
                Estimasi emisi karbon tercegah dari order disetujui:{" "}
                <span className="font-bold text-white tabular-nums">
                  {loading
                    ? "—"
                    : `${estimatedCo2SavedKg.toLocaleString("id-ID")} kg CO₂e`}
                </span>
              </div>
            </div>
          </div>
          <div className="text-[11px] font-mono text-slate-300 bg-[#060e20]/80 border border-[#222a3d] px-3 py-1.5 rounded-lg">
            Second-Life BESS · Refurbish · Recycle B3
          </div>
        </div>

        {/* 4 KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-2xl bg-[#131b2e] border border-[#222a3d] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Total Baterai Dianalisis</span>
              <Layers className="h-4 w-4 text-[#89ceff]" />
            </div>
            <div className="text-2xl font-bold text-white mt-2 tabular-nums">
              {loading ? "—" : (summary?.total_analyzed ?? 0)}
            </div>
          </div>

          <div className="rounded-2xl bg-[#131b2e] border border-[#222a3d] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Menunggu Persetujuan HITL</span>
              <Clock className="h-4 w-4 text-[#ffb95f]" />
            </div>
            <div className="text-2xl font-bold text-[#ffb95f] mt-2 tabular-nums">
              {loading ? "—" : (summary?.pending_approval ?? 0)}
            </div>
          </div>

          <div className="rounded-2xl bg-[#131b2e] border border-[#222a3d] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Order Disetujui</span>
              <CheckCircle2 className="h-4 w-4 text-[#4edea3]" />
            </div>
            <div className="text-2xl font-bold text-[#4edea3] mt-2 tabular-nums">
              {loading ? "—" : (summary?.approved ?? 0)}
            </div>
          </div>

          <div className="rounded-2xl bg-[#131b2e] border border-[#222a3d] p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Total Estimasi Nilai Sirkular</span>
              <Coins className="h-4 w-4 text-[#4edea3]" />
            </div>
            <div className="text-xl font-bold text-white mt-2 tabular-nums">
              {loading
                ? "—"
                : formatIdr(summary?.total_circular_value_idr ?? 0)}
            </div>
          </div>
        </div>

        {/* Circular Pathway Distribution + Corridor Map */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-2xl bg-[#131b2e] border border-[#222a3d] p-5 space-y-3 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">
                Ringkasan Distribusi Jalur Sirkular
              </h2>
              <span className="text-xs text-slate-400 tabular-nums">
                Total: {totalPathways} asesmen
              </span>
            </div>
            <div className="space-y-3">
              {[
                {
                  label: "Second-Life BESS",
                  count: distribution?.SECOND_LIFE_BESS ?? 0,
                  bar: "bg-[#10b981]",
                  badge: "text-[#4edea3] bg-emerald-500/10 border-emerald-500/30",
                },
                {
                  label: "Refurbish Modul",
                  count: distribution?.REFURBISH ?? 0,
                  bar: "bg-[#0ea5e9]",
                  badge: "text-[#89ceff] bg-sky-500/10 border-sky-500/30",
                },
                {
                  label: "Recycle B3",
                  count: distribution?.RECYCLE_B3 ?? 0,
                  bar: "bg-rose-500",
                  badge: "text-rose-300 bg-rose-500/10 border-rose-500/30",
                },
              ].map((item) => {
                const pct =
                  totalPathways > 0
                    ? Math.round((item.count / totalPathways) * 100)
                    : 0;
                return (
                  <div
                    key={item.label}
                    className="rounded-xl bg-[#060e20] border border-[#222a3d] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${item.badge}`}
                      >
                        {item.label}
                      </span>
                      <span className="text-sm font-bold text-white tabular-nums">
                        {item.count} unit{" "}
                        <span className="text-xs font-normal text-slate-400">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#171f33] overflow-hidden">
                      <div
                        className={`h-full ${item.bar} transition-all`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5">
            <CorridorMap
              secondLifeCount={distribution?.SECOND_LIFE_BESS ?? 0}
              refurbishCount={distribution?.REFURBISH ?? 0}
              recycleCount={distribution?.RECYCLE_B3 ?? 0}
            />
          </div>
        </div>

        {/* Order History Table with Filters & Search */}
        <div className="rounded-2xl bg-[#131b2e] border border-[#222a3d] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#222a3d] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { key: "ALL", label: "Semua" },
                  { key: "PENDING_APPROVAL", label: "Menunggu HITL" },
                  { key: "APPROVED", label: "Disetujui" },
                  { key: "REJECTED", label: "Ditolak" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    statusFilter === tab.key
                      ? "bg-[#10b981] text-[#020617] font-semibold"
                      : "bg-[#060e20] text-slate-300 hover:bg-[#171f33] border border-[#222a3d]"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode manifest atau mobil..."
                className="w-full rounded-lg bg-[#060e20] border border-[#222a3d] pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#0ea5e9]/60"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-8 flex items-center justify-center gap-2 text-xs text-slate-400">
              <Loader2 className="h-4 w-4 animate-spin" />
              Memuat data dari Supabase...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm text-slate-300 font-medium">
                {orders.length === 0
                  ? "Belum ada asesmen baterai yang dijalankan."
                  : "Tidak ada order yang cocok dengan filter saat ini."}
              </p>
              <p className="text-xs text-slate-500">
                Buka halaman Triage &amp; Agen AI dan coba salah satu dari 3
                preset uji cepat.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#060e20] text-slate-400 border-b border-[#222a3d]">
                  <tr>
                    <th className="px-4 py-3 font-medium">Kode Manifest</th>
                    <th className="px-4 py-3 font-medium">
                      Model Mobil &amp; Kimia
                    </th>
                    <th className="px-4 py-3 font-medium">SoH</th>
                    <th className="px-4 py-3 font-medium">Jalur</th>
                    <th className="px-4 py-3 font-medium">Mitra Terpilih</th>
                    <th className="px-4 py-3 font-medium">
                      Estimasi Nilai Bersih
                    </th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222a3d]">
                  {filteredOrders.map((order) => {
                    const a = order.assessment;
                    const p = order.partner;
                    return (
                      <tr key={order.id} className="hover:bg-[#171f33]/70">
                        <td className="px-4 py-3 font-mono text-slate-200">
                          {order.manifest_code || "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-white">
                            {a?.vehicle_model || "-"}
                          </div>
                          <div className="text-[11px] text-slate-400 tabular-nums">
                            {a?.chemistry} · {a?.capacity_kwh} kWh
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-200 tabular-nums">
                          {a?.soh_pct ?? "-"}%
                        </td>
                        <td className="px-4 py-3 text-slate-200">
                          {pathwayLabel(a?.recommended_pathway)}
                        </td>
                        <td className="px-4 py-3 text-slate-200">
                          {p?.name || "-"}
                        </td>
                        <td className="px-4 py-3 font-semibold text-[#4edea3] tabular-nums">
                          {formatIdr(Number(order.net_value_idr))}
                        </td>
                        <td className="px-4 py-3">{statusBadge(order.status)}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {order.status === "APPROVED" &&
                              order.manifest_download_url && (
                                <a
                                  href={order.manifest_download_url}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 px-2.5 py-1 text-[11px] font-medium text-[#4edea3]"
                                >
                                  <FileDown className="h-3.5 w-3.5" />
                                  Unduh PDF
                                </a>
                              )}
                            <button
                              type="button"
                              onClick={() =>
                                setSelectedOrder(
                                  selectedOrder?.id === order.id ? null : order
                                )
                              }
                              className={`rounded-lg px-2.5 py-1 text-[11px] font-medium cursor-pointer ${
                                order.status === "PENDING_APPROVAL"
                                  ? "bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-[#ffb95f]"
                                  : "bg-[#171f33] hover:bg-[#222a3d] text-slate-200"
                              }`}
                            >
                              {selectedOrder?.id === order.id
                                ? "Tutup"
                                : order.status === "PENDING_APPROVAL"
                                  ? "Tinjau HITL"
                                  : "Lihat Detail"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {selectedOrder && (
            <div className="border-t border-[#222a3d] bg-[#060e20] p-5 space-y-4 text-xs">
              <div className="space-y-1.5">
                <div className="font-semibold text-white">
                  Detail Reasoning Agen AI —{" "}
                  {selectedOrder.assessment?.vehicle_model}
                </div>
                <p className="text-slate-300 leading-relaxed">
                  {selectedOrder.assessment?.agent_reasoning}
                </p>
                {selectedOrder.rejection_reason && (
                  <p className="text-rose-300">
                    Alasan Penolakan: {selectedOrder.rejection_reason}
                  </p>
                )}
              </div>

              {selectedOrder.status === "PENDING_APPROVAL" &&
                selectedOrder.assessment &&
                (selectedOrder.candidate_options_json?.length ?? 0) > 0 && (
                  <HitlApprovalCard
                    orderId={selectedOrder.id}
                    recommendation={{
                      pathway: selectedOrder.assessment.recommended_pathway,
                      grade_label: pathwayLabel(
                        selectedOrder.assessment.recommended_pathway
                      ),
                      safety_flag: Boolean(selectedOrder.assessment.safety_flag),
                      risk_note: selectedOrder.assessment.safety_flag
                        ? "Baterai berisiko limbah B3. Pastikan prosedur isolasi dan pengemasan terverifikasi."
                        : "",
                      reasoning_summary:
                        selectedOrder.assessment.agent_reasoning,
                      recommended_partner_id: selectedOrder.partner_id,
                      recommended_net_value_idr: Number(
                        selectedOrder.net_value_idr
                      ),
                      status: selectedOrder.status,
                      message: "Menunggu persetujuan HITL.",
                    }}
                    modelSummary={selectedOrder.assessment.agent_reasoning}
                    partnerOptions={selectedOrder.candidate_options_json ?? []}
                    onDecisionComplete={() => {
                      void loadDashboard();
                    }}
                  />
                )}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
