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
            <h1 className="text-xl font-bold text-white">
              Direktori Mitra &amp; Arsip Manifest PDF
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Katalog mitra offtaker resmi (Data Sintetis) serta arsip dokumen
              serah terima yang telah disetujui HITL.
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-[#131b2e] border border-[#222a3d] p-1">
            <button
              type="button"
              onClick={() => setTab("directory")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                tab === "directory"
                  ? "bg-[#10b981] text-[#020617] font-semibold"
                  : "text-slate-300 hover:text-white"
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
                  ? "bg-[#10b981] text-[#020617] font-semibold"
                  : "text-slate-300 hover:text-white"
              }`}
            >
              <FileText className="h-3.5 w-3.5" />
              Arsip Manifest PDF ({approvedOrders.length})
            </button>
          </div>
        </div>

        {tab === "directory" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-[#131b2e] border border-[#222a3d] p-4">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Jenis Mitra:</span>
                <select
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                  className="rounded-xl bg-[#060e20] border border-[#222a3d] px-3 py-1.5 text-xs text-white"
                >
                  <option value="ALL">Semua</option>
                  <option value="SECOND_LIFE_BESS">Second-Life BESS</option>
                  <option value="REFURBISH">Refurbish</option>
                  <option value="RECYCLE_B3">Recycle B3</option>
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Kimia Baterai:</span>
                <select
                  value={chemFilter}
                  onChange={(e) => setChemFilter(e.target.value)}
                  className="rounded-xl bg-[#060e20] border border-[#222a3d] px-3 py-1.5 text-xs text-white"
                >
                  <option value="ALL">Semua (LFP &amp; NMC)</option>
                  <option value="LFP">LFP</option>
                  <option value="NMC">NMC</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="p-8 flex items-center justify-center gap-2 text-xs text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin" />
                Memuat direktori mitra...
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {partners.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl bg-[#131b2e] border border-[#222a3d] p-5 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-white">
                          {p.name}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Kota: {p.city} · Kimia:{" "}
                          {p.accepted_chemistry.join(", ")}
                        </p>
                      </div>
                      <span className="rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                        {pathwayLabel(p.partner_type)}
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#060e20] border border-[#222a3d] p-3 text-xs">
                      <div>
                        <div className="text-[11px] text-slate-500">
                          Tarif / kWh
                        </div>
                        <div className="font-semibold text-emerald-400">
                          {formatIdr(p.rate_per_kwh_idr)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-500">
                          Biaya Logistik Dasar
                        </div>
                        <div className="font-semibold text-slate-200">
                          {formatIdr(p.logistics_base_fee_idr)}
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] text-slate-400 space-y-1">
                      <div>
                        <span className="text-slate-500">Izin/Catatan:</span>{" "}
                        {p.license_note}
                      </div>
                      <div className="truncate">
                        <span className="text-slate-500">Webhook:</span>{" "}
                        <code className="text-slate-300">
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
          <div className="rounded-2xl bg-[#131b2e] border border-[#222a3d] overflow-hidden">
            {approvedOrders.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                Belum ada order berstatus APPROVED. Setujui order di halaman
                Triage untuk menerbitkan Manifest PDF.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#060e20] text-slate-400 border-b border-[#222a3d]">
                    <tr>
                      <th className="px-4 py-3 font-medium">Kode Manifest</th>
                      <th className="px-4 py-3 font-medium">Tanggal Approval</th>
                      <th className="px-4 py-3 font-medium">Approver HITL</th>
                      <th className="px-4 py-3 font-medium">Mitra</th>
                      <th className="px-4 py-3 font-medium">Nilai Bersih</th>
                      <th className="px-4 py-3 font-medium text-right">PDF</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {approvedOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-800/30">
                        <td className="px-4 py-3 font-mono text-emerald-300 font-semibold">
                          {o.manifest_code}
                        </td>
                        <td className="px-4 py-3 text-slate-300">
                          {new Date(o.approved_at).toLocaleString("id-ID", {
                            timeZone: "Asia/Jakarta",
                          })}{" "}
                          WIB
                        </td>
                        <td className="px-4 py-3 text-slate-200">
                          {o.approved_by}
                        </td>
                        <td className="px-4 py-3 text-slate-200">
                          {o.partner?.name || "-"}
                        </td>
                        <td className="px-4 py-3 font-semibold text-white">
                          {formatIdr(Number(o.net_value_idr))}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {o.manifest_download_url && (
                            <a
                              href={o.manifest_download_url}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 px-3 py-1.5 text-[11px] font-medium text-emerald-300"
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

