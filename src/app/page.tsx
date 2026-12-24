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
      <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
        Disetujui
      </span>
    );
  }
  if (status === "REJECTED") {
    return (
      <span className="inline-flex items-center rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-[11px] font-medium text-rose-700">
        Ditolak
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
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
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Dashboard Ringkasan Sirkular
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Pantau hasil triage agen ReVolt AI, antrean persetujuan HITL, dan
              estimasi nilai sirkular baterai EV (Data Sintetis).
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadDashboard}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 transition cursor-pointer shadow-2xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Muat Ulang
            </button>
            <Link
              href="/triage"
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 py-2 text-xs transition shadow-sm"
            >
              <Activity className="h-3.5 w-3.5" />
              Mulai Triage Baru
            </Link>
          </div>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        {/* Asymmetric Bento Grid: Hero Impact + 4 KPI Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-5 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white p-6 flex flex-col justify-between shadow-sm">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider bg-white/15 px-2.5 py-1 rounded-full">
                <Leaf className="h-3.5 w-3.5" />
                Dampak Dekarbonisasi
              </span>
              <Coins className="h-5 w-5 text-emerald-200" />
            </div>
            <div className="my-4">
              <div className="text-xs text-emerald-100">
                Total Estimasi Nilai Sirkular Disetujui
              </div>
              <div className="text-3xl font-bold tracking-tight mt-1 tabular-nums">
                {loading
                  ? "—"
                  : formatIdr(summary?.total_circular_value_idr ?? 0)}
              </div>
            </div>
            <div className="pt-3 border-t border-white/15 flex items-center justify-between text-xs text-emerald-50">
              <span>Emisi Karbon Tercegah</span>
              <span className="font-bold tabular-nums">
                {loading
                  ? "—"
                  : `${estimatedCo2SavedKg.toLocaleString("id-ID")} kg CO₂e`}
              </span>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Total Baterai Dianalisis</span>
                <div className="h-8 w-8 rounded-lg bg-sky-50 border border-sky-200 flex items-center justify-center">
                  <Layers className="h-4 w-4 text-sky-600" />
                </div>
              </div>
              <div className="text-3xl font-bold text-slate-900 mt-4 tabular-nums tracking-tight">
                {loading ? "—" : (summary?.total_analyzed ?? 0)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Asesmen tercatat di Supabase
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Menunggu HITL</span>
                <div className="h-8 w-8 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center">
                  <Clock className="h-4 w-4 text-amber-600" />
                </div>
              </div>
              <div className="text-3xl font-bold text-amber-600 mt-4 tabular-nums tracking-tight">
                {loading ? "—" : (summary?.pending_approval ?? 0)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Butuh verifikasi teknisi
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200/90 p-5 flex flex-col justify-between shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Order Disetujui</span>
                <div className="h-8 w-8 rounded-lg bg-emerald-50 border border-emerald-200 flex items-center justify-center">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                </div>
              </div>
              <div className="text-3xl font-bold text-emerald-600 mt-4 tabular-nums tracking-tight">
                {loading ? "—" : (summary?.approved ?? 0)}
              </div>
              <div className="text-[11px] text-slate-500 mt-1">
                Manifest &amp; webhook terbit
              </div>
            </div>
          </div>
        </div>

        {/* Circular Pathway Distribution + Corridor Map */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200/90 p-5 space-y-3 flex flex-col justify-between shadow-xs">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Ringkasan Distribusi Jalur Sirkular
              </h2>
              <span className="text-xs text-slate-500 tabular-nums">
                Total: {totalPathways} asesmen
              </span>
            </div>
            <div className="space-y-3">
              {[
                {
                  label: "Second-Life BESS",
                  count: distribution?.SECOND_LIFE_BESS ?? 0,
                  bar: "bg-emerald-500",
                  badge: "text-emerald-700 bg-emerald-50 border-emerald-200",
                },
                {
                  label: "Refurbish Modul",
                  count: distribution?.REFURBISH ?? 0,
                  bar: "bg-sky-500",
                  badge: "text-sky-700 bg-sky-50 border-sky-200",
                },
                {
                  label: "Recycle B3",
                  count: distribution?.RECYCLE_B3 ?? 0,
                  bar: "bg-rose-500",
                  badge: "text-rose-700 bg-rose-50 border-rose-200",
                },
              ].map((item) => {
                const pct =
                  totalPathways > 0
                    ? Math.round((item.count / totalPathways) * 100)
                    : 0;
                return (
                  <div
                    key={item.label}
                    className="rounded-xl bg-slate-50/90 border border-slate-200/80 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${item.badge}`}
                      >
                        {item.label}
                      </span>
                      <span className="text-sm font-bold text-slate-900 tabular-nums">
                        {item.count} unit{" "}
                        <span className="text-xs font-normal text-slate-500">
                          ({pct}%)
                        </span>
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-200/80 overflow-hidden">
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
        <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-xs">
          <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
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
                      ? "bg-slate-900 text-white font-semibold"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-64">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode manifest atau mobil..."
                className="w-full rounded-lg bg-slate-50 border border-slate-200 pl-8 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>
          </div>

          {loading ? (
            <div className="p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" />
              Memuat data dari Supabase...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <p className="text-sm text-slate-700 font-medium">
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
                <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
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
                <tbody className="divide-y divide-slate-100">
                  {filteredOrders.map((order) => {
                    const a = order.assessment;
                    const p = order.partner;
                    return (
                      <tr key={order.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-mono text-slate-700">
                          {order.manifest_code || "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">
                            {a?.vehicle_model || "-"}
                          </div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {a?.chemistry} · {a?.capacity_kwh} kWh
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-700 tabular-nums">
                          {a?.soh_pct ?? "-"}%
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {pathwayLabel(a?.recommended_pathway)}
                        </td>
                        <td className="px-4 py-3 text-slate-700">
                          {p?.name || "-"}
                        </td>
                        <td className="px-4 py-3 font-semibold text-emerald-700 tabular-nums">
                          {formatIdr(Number(order.net_value_idr))}
                        </td>
                        <td className="px-4 py-3">{statusBadge(order.status)}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-2">
                            {order.status === "APPROVED" &&
                              order.manifest_download_url && (
                                <a
                                  href={order.manifest_download_url}
                                  className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-2.5 py-1 text-[11px] font-medium text-emerald-700"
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
                                  ? "bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-700"
                                  : "bg-slate-100 hover:bg-slate-200 text-slate-700"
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
            <div className="border-t border-slate-200 bg-slate-50/70 p-5 space-y-4 text-xs">
              <div className="space-y-1.5">
                <div className="font-semibold text-slate-900">
                  Detail Reasoning Agen AI —{" "}
                  {selectedOrder.assessment?.vehicle_model}
                </div>
                <p className="text-slate-600 leading-relaxed">
                  {selectedOrder.assessment?.agent_reasoning}
                </p>
                {selectedOrder.rejection_reason && (
                  <p className="text-rose-600 font-medium">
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
