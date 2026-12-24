"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileDown,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";

export interface PartnerOption {
  partner_id: string;
  id?: string;
  name: string;
  partner_type: string;
  accepted_chemistry: string[];
  city: string;
  rate_per_kwh_idr: number;
  logistics_base_fee_idr: number;
  webhook_endpoint: string;
  gross_value_idr: number;
  logistics_fee_idr: number;
  net_value_idr: number;
  is_recommended?: boolean;
}

export interface AnalyzeRecommendation {
  pathway: string;
  grade_label: string;
  safety_flag: boolean;
  risk_note: string;
  reasoning_summary: string;
  recommended_partner_id: string;
  recommended_net_value_idr: number;
  status: string;
  message: string;
}

interface HitlApprovalCardProps {
  orderId: string;
  recommendation: AnalyzeRecommendation;
  modelSummary: string;
  partnerOptions: PartnerOption[];
  onDecisionComplete?: () => void;
  onResetTriage?: () => void;
}

function formatIdr(value: number): string {
  const prefix = value < 0 ? "-Rp" : "Rp";
  return `${prefix}${Math.abs(value).toLocaleString("id-ID")}`;
}

function pathwayBadge(pathway: string) {
  if (pathway === "SECOND_LIFE_BESS") {
    return {
      label: "Second-Life BESS",
      className: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
  }
  if (pathway === "REFURBISH") {
    return {
      label: "Refurbish Modul",
      className: "bg-sky-50 text-sky-700 border-sky-200",
    };
  }
  return {
    label: "Recycle B3",
    className: "bg-rose-50 text-rose-700 border-rose-200",
  };
}

export function HitlApprovalCard({
  orderId,
  recommendation,
  modelSummary,
  partnerOptions,
  onDecisionComplete,
  onResetTriage,
}: HitlApprovalCardProps) {
  const [selectedPartnerId, setSelectedPartnerId] = useState<string>(
    recommendation.recommended_partner_id ||
      partnerOptions[0]?.partner_id ||
      ""
  );
  const [safetyConfirmed, setSafetyConfirmed] = useState(false);
  const [rejectMode, setRejectMode] = useState(false);
  const [rejectionReason, setRejectionReason] = useState("");
  const [submitting, setSubmitting] = useState<"approve" | "reject" | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [approvedResult, setApprovedResult] = useState<{
    manifest_code: string;
    download_url: string;
    partner_name: string;
    message: string;
  } | null>(null);
  const [rejectedReasonSaved, setRejectedReasonSaved] = useState<string | null>(
    null
  );

  const badge = pathwayBadge(recommendation.pathway);
  const mustConfirmSafety = recommendation.safety_flag;
  const canApprove =
    Boolean(selectedPartnerId) &&
    (!mustConfirmSafety || safetyConfirmed) &&
    !submitting;

  const topPartner = partnerOptions[0];
  const secondPartner = partnerOptions[1];
  const savingsDiff =
    topPartner && secondPartner
      ? topPartner.net_value_idr - secondPartner.net_value_idr
      : 0;

  async function handleApprove() {
    if (!canApprove) return;
    setError(null);
    setSubmitting("approve");

    try {
      const res = await fetch("/api/orders/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: orderId,
          selected_partner_id: selectedPartnerId,
          safety_confirmed: safetyConfirmed,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(
          json?.error?.message || "Gagal menyetujui order. Silakan coba lagi."
        );
        setSubmitting(null);
        return;
      }

      const d = json.data;
      setApprovedResult({
        manifest_code: d.manifest?.manifest_code || d.order?.manifest_code,
        download_url:
          d.manifest?.download_url || d.order?.manifest_download_url,
        partner_name:
          d.webhook_log?.partner_name ||
          partnerOptions.find((p) => p.partner_id === selectedPartnerId)
            ?.name ||
          "Mitra Terpilih",
        message: d.message || "Order disetujui dan dieksekusi.",
      });
      onDecisionComplete?.();
    } catch {
      setError("Koneksi gagal saat menyetujui order.");
    } finally {
      setSubmitting(null);
    }
  }

  async function handleReject() {
    if (rejectionReason.trim().length < 3) {
      setError("Isi alasan penolakan/penahanan minimal 3 karakter.");
      return;
    }
    setError(null);
    setSubmitting("reject");

    try {
      const res = await fetch("/api/orders/reject", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          order_id: orderId,
          rejection_reason: rejectionReason.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json?.error?.message || "Gagal menolak order.");
        setSubmitting(null);
        return;
      }

      setRejectedReasonSaved(rejectionReason.trim());
      onDecisionComplete?.();
    } catch {
      setError("Koneksi gagal saat menolak order.");
    } finally {
      setSubmitting(null);
    }
  }

  if (approvedResult) {
    return (
      <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-5 space-y-4">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-6 w-6 text-emerald-600 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Order Disetujui &amp; Dieksekusi (HITL Commit)
            </h3>
            <p className="text-xs text-slate-700 mt-1">
              Manifest{" "}
              <code className="font-mono text-emerald-700 font-semibold">
                {approvedResult.manifest_code}
              </code>{" "}
              telah diterbitkan dan payload JSON telah dikirim ke simulasi inbox
              webhook{" "}
              <span className="font-semibold text-slate-900">
                {approvedResult.partner_name}
              </span>
              .
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          {approvedResult.download_url && (
            <a
              href={approvedResult.download_url}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 py-2.5 text-xs transition shadow-xs"
            >
              <FileDown className="h-4 w-4" />
              Unduh PDF Manifest Serah Terima
            </a>
          )}

          <Link
            href="/webhook-inbox"
            className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-medium px-4 py-2.5 text-xs transition"
          >
            Buka Inbox Webhook Mitra
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
          {onResetTriage && (
            <button
              type="button"
              onClick={onResetTriage}
              className="inline-flex items-center gap-2 rounded-xl bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-medium px-4 py-2.5 text-xs transition cursor-pointer"
            >
              Analisis Baterai Berikutnya
            </button>
          )}
        </div>
      </div>
    );
  }

  if (rejectedReasonSaved) {
    return (
      <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 space-y-2">
        <div className="flex items-center gap-2 text-rose-700 font-semibold text-sm">
          <XCircle className="h-5 w-5" />
          Order Ditolak / Ditahan untuk Inspeksi Lanjutan
        </div>
        <p className="text-xs text-slate-700">
          Alasan teknisi: <span className="italic">{rejectedReasonSaved}</span>
        </p>
        <p className="text-[11px] text-slate-500">
          Tidak ada webhook yang dikirim dan tidak ada manifest yang dibuat.
        </p>
        {onResetTriage && (
          <div className="pt-2">
            <button
              type="button"
              onClick={onResetTriage}
              className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-medium px-4 py-2 text-xs transition cursor-pointer"
            >
              Analisis Baterai Berikutnya
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl bg-white border-2 border-amber-300/90 p-5 space-y-4 shadow-md shadow-amber-100/60">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-amber-600" />
          <h3 className="text-sm font-bold text-slate-900">
            Gerbang Persetujuan Human-in-the-Loop (HITL)
          </h3>
        </div>
        <span
          className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${badge.className}`}
        >
          {badge.label}
        </span>
      </div>

      {recommendation.safety_flag && (
        <div className="rounded-xl bg-rose-50 border border-rose-300 p-3.5 flex items-start gap-3">
          <ShieldAlert className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <div className="text-xs font-bold text-rose-800 uppercase tracking-wide">
              Safety Flag B3 Aktif — Jalur Second-Life Diblokir
            </div>
            <p className="text-xs text-rose-700 mt-1 leading-relaxed">
              {recommendation.risk_note}
            </p>
          </div>
        </div>
      )}

      <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5 space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Ringkasan Reasoning Agen AI ({recommendation.grade_label})
        </div>
        <p className="text-xs text-slate-700 leading-relaxed">
          {recommendation.reasoning_summary || modelSummary}
        </p>
        {!recommendation.safety_flag && recommendation.risk_note && (
          <p className="text-[11px] text-amber-700 pt-1">
            {recommendation.risk_note}
          </p>
        )}
      </div>

      <div className="space-y-2">
        <div className="text-xs font-semibold text-slate-800">
          Pilih Mitra Offtaker (Dapat Diganti Teknisi):
        </div>
        <div className="space-y-2">
          {partnerOptions.map((partner, idx) => {
            const isSelected = partner.partner_id === selectedPartnerId;
            return (
              <label
                key={partner.partner_id}
                className={`block rounded-xl border p-3.5 cursor-pointer transition-all ${
                  isSelected
                    ? "bg-emerald-50/70 border-emerald-400 shadow-2xs"
                    : "bg-white border-slate-200 hover:border-slate-300 hover:bg-slate-50/50"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <input
                      type="radio"
                      name={`partner_choice_${orderId}`}
                      checked={isSelected}
                      onChange={() => setSelectedPartnerId(partner.partner_id)}
                      className="mt-1 accent-emerald-600"
                    />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-semibold text-slate-900">
                          {partner.name}
                        </span>
                        {(partner.is_recommended || idx === 0) && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200">
                            Rekomendasi Utama
                            {savingsDiff > 0
                              ? ` (+${formatIdr(savingsDiff)} lebih optimal)`
                              : ""}
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        Kota: {partner.city} · Tarif:{" "}
                        {formatIdr(partner.rate_per_kwh_idr)}/kWh
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        Nilai Kotor: {formatIdr(partner.gross_value_idr)} ·
                        Ongkos Angkut B3: {formatIdr(partner.logistics_fee_idr)}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[10px] text-slate-500">
                      Nilai Bersih
                    </div>
                    <div
                      className={`text-sm font-bold tabular-nums ${
                        partner.net_value_idr >= 0
                          ? "text-emerald-600"
                          : "text-rose-600"
                      }`}
                    >
                      {formatIdr(partner.net_value_idr)}
                    </div>
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </div>

      {mustConfirmSafety && (
        <label className="flex items-start gap-2.5 rounded-xl bg-rose-50 border border-rose-300 p-3 cursor-pointer">
          <input
            type="checkbox"
            checked={safetyConfirmed}
            onChange={(e) => setSafetyConfirmed(e.target.checked)}
            className="mt-0.5 accent-rose-600"
          />
          <span className="text-xs text-rose-800 font-medium leading-snug">
            Saya telah memverifikasi prosedur isolasi dan pengemasan limbah B3
            sesuai standar bengkel.
          </span>
        </label>
      )}

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {rejectMode ? (
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2.5">
          <label className="block text-xs font-medium text-slate-700">
            Alasan Penolakan / Penahanan Inspeksi Lanjutan
          </label>
          <textarea
            rows={2}
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder="Contoh: Ditahan untuk inspeksi lanjutan oleh teknisi."
            className="w-full rounded-lg bg-white border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
          />
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={submitting === "reject"}
              onClick={handleReject}
              className="rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold px-4 py-2 text-xs transition cursor-pointer disabled:opacity-60"
            >
              {submitting === "reject"
                ? "Menyimpan..."
                : "Konfirmasi Tolak Order"}
            </button>
            <button
              type="button"
              onClick={() => {
                setRejectMode(false);
                setError(null);
              }}
              className="rounded-xl bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 px-3 py-2 text-xs transition cursor-pointer"
            >
              Batal
            </button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={!canApprove}
            onClick={handleApprove}
            className="flex-1 min-w-[200px] rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-semibold py-2.5 px-4 text-xs transition flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            {submitting === "approve" ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Mengeksekusi Order...
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                Setujui &amp; Eksekusi Order
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setRejectMode(true)}
            className="rounded-xl bg-white hover:bg-rose-50 border border-rose-200 text-rose-600 font-medium py-2.5 px-4 text-xs transition cursor-pointer"
          >
            Tolak / Tahan
          </button>
        </div>
      )}
    </div>
  );
}
