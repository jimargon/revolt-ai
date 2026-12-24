"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Building2, FileDown, FileText, Loader2 } from "lucide-react";
import { AppShell } from "@/components/app-shell";

interface PartnerItem {
  id: string;
  name: string;
  partner_type: string;
  accepted_chemistry: string[];
  city: string;
  rate_per_kwh_idr: number;
  logistics_base_fee_idr: number;
  webhook_endpoint: string;
  license_note: string;
}

interface ApprovedOrder {
  id: string;
  manifest_code: string;
  manifest_download_url: string | null;
  approved_at: string;
  approved_by: string;
  net_value_idr: number;
  partner: {
    name: string;
  } | null;
}

function formatIdr(value: number): string {
  const prefix = value < 0 ? "-Rp" : "Rp";
  return `${prefix}${Math.abs(value).toLocaleString("id-ID")}`;
}

function pathwayLabel(type: string) {
  if (type === "SECOND_LIFE_BESS") return "Second-Life BESS";
  if (type === "REFURBISH") return "Refurbish";
  if (type === "RECYCLE_B3") return "Recycle B3";
  return type;
}

export default function PartnersPage() {
  const router = useRouter();
  const [tab, setTab] = useState<"directory" | "manifests">("directory");
  const [typeFilter, setTypeFilter] = useState("ALL");
  const [chemFilter, setChemFilter] = useState("ALL");
  const [partners, setPartners] = useState<PartnerItem[]>([]);
  const [approvedOrders, setApprovedOrders] = useState<ApprovedOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const params = new URLSearchParams();
        if (typeFilter !== "ALL") params.set("partner_type", typeFilter);
        if (chemFilter !== "ALL") params.set("chemistry", chemFilter);
        const queryStr = params.toString();

        const [partnersRes, ordersRes] = await Promise.all([
          fetch(`/api/partners${queryStr ? `?${queryStr}` : ""}`, {
            cache: "no-store",
          }),
          fetch("/api/orders", { cache: "no-store" }),
        ]);

        if (partnersRes.status === 401 || ordersRes.status === 401) {
          router.push("/login");
          return;
        }

        const partnersJson = await partnersRes.json();
        const ordersJson = await ordersRes.json();

        setPartners(partnersJson?.data?.partners ?? []);
        const approved = (ordersJson?.data?.orders ?? []).filter(
          (o: { status: string }) => o.status === "APPROVED"
        );
        setApprovedOrders(approved);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [typeFilter, chemFilter, router]);

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Direktori Mitra &amp; Arsip Manifest PDF
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Katalog mitra offtaker resmi (Data Sintetis) serta arsip dokumen
              serah terima yang telah disetujui HITL.
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 shadow-2xs">
            <button
              type="button"
              onClick={() => setTab("directory")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                tab === "directory"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Direktori Mitra ({partners.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("manifests")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                tab === "manifests"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Arsip Manifest PDF ({approvedOrders.length})
            </button>
          </div>
        </div>

        {tab === "directory" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white border border-slate-200/90 p-4 shadow-xs">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-500">
                  Jenis Mitra:
                </span>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs text-slate-900"
                >
                  <option value="ALL">Semua</option>
                  <option value="SECOND_LIFE_BESS">Second-Life BESS</option>
                  <option value="REFURBISH">Refurbish</option>
                  <option value="RECYCLE_B3">Recycle B3</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-slate-500">
                  Kimia Baterai:
                </span>
                <select
                  value={chemFilter}
                  onChange={(e) => setChemFilter(e.target.value)}
                  className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-1.5 text-xs text-slate-900"
                >
                  <option value="ALL">Semua (LFP &amp; NMC)</option>
                  <option value="LFP">LFP</option>
                  <option value="NMC">NMC</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-4 w-4 animate-spin" />
                Memuat direktori mitra...
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {partners.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl bg-white border border-slate-200/90 p-5 space-y-3 shadow-xs hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          {p.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Kota: {p.city} · Kimia:{" "}
                          {p.accepted_chemistry.join(", ")}
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                        {pathwayLabel(p.partner_type)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs">
                      <div>
                        <div className="text-[11px] text-slate-500">
                          Tarif / kWh
                        </div>
                        <div className="font-bold text-emerald-700 tabular-nums">
                          {formatIdr(p.rate_per_kwh_idr)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">
                          Biaya Logistik Dasar
                        </div>
                        <div className="font-bold text-slate-800 tabular-nums">
                          {formatIdr(p.logistics_base_fee_idr)}
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-500 space-y-1">
                      <div>
                        <span className="text-slate-400">Izin/Catatan:</span>{" "}
                        {p.license_note}
                      </div>
                      <div className="truncate">
                        <span className="text-slate-400">Webhook:</span>{" "}
                        <code className="text-slate-700 font-mono">
                          {p.webhook_endpoint}
                        </code>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-slate-200/90 overflow-hidden shadow-xs">
            {approvedOrders.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Belum ada order berstatus APPROVED. Setujui order di halaman
                Triage untuk menerbitkan Manifest PDF.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-3 font-medium">Kode Manifest</th>
                      <th className="px-4 py-3 font-medium">Tanggal Approval</th>
                      <th className="px-4 py-3 font-medium">Approver HITL</th>
                      <th className="px-4 py-3 font-medium">Mitra</th>
                      <th className="px-4 py-3 font-medium">Nilai Bersih</th>
                      <th className="px-4 py-3 font-medium text-right">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {approvedOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50/80">
                        <td className="px-4 py-3 font-mono text-emerald-700 font-semibold">
                          {o.manifest_code}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {new Date(o.approved_at).toLocaleString("id-ID", {
                            timeZone: "Asia/Jakarta",
                          })}{" "}
                          WIB
                        </td>
                        <td className="px-4 py-3 text-slate-800">
                          {o.approved_by}
                        </td>
                        <td className="px-4 py-3 text-slate-800">
                          {o.partner?.name || "-"}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-900 tabular-nums">
                          {formatIdr(Number(o.net_value_idr))}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {o.manifest_download_url && (
                            <a
                              href={o.manifest_download_url}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 px-3 py-1.5 text-[11px] font-medium text-emerald-700"
                            >
                              <FileDown className="h-3.5 w-3.5" />
                              Unduh Ulang PDF
                            </a>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
