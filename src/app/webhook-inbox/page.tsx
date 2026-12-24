"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCircle2, Copy, Loader2, RefreshCw, Webhook } from "lucide-react";
import { AppShell } from "@/components/app-shell";

interface WebhookItem {
  id: string;
  order_id: string;
  partner_name: string;
  endpoint_url: string;
  manifest_code?: string | null;
  payload_json: Record<string, unknown>;
  http_status: number;
  created_at: string;
}

export default function WebhookInboxPage() {
  const router = useRouter();
  const [webhooks, setWebhooks] = useState<WebhookItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadWebhooks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/webhooks?limit=50", { cache: "no-store" });
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(json?.error?.message || "Gagal memuat log webhook.");
      } else {
        setWebhooks(json.data?.webhooks ?? json.data?.items ?? []);
      }
    } catch {
      setError("Koneksi gagal saat memuat inbox webhook.");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    const id = setTimeout(() => {
      void loadWebhooks();
    }, 0);
    return () => clearTimeout(id);
  }, [loadWebhooks]);

  async function handleCopyJson(id: string, payload: Record<string, unknown>) {
    try {
      await navigator.clipboard.writeText(JSON.stringify(payload, null, 2));
      setCopiedId(id);
      setTimeout(() => {
        setCopiedId((prev) => (prev === id ? null : prev));
      }, 1800);
    } catch {
      // Clipboard API unavailable
    }
  }

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Simulasi Inbox Webhook Mitra
            </h1>
            <p className="text-xs text-slate-500 mt-1">
              Bukti eksekusi eksternal: setiap persetujuan HITL mengirim payload
              JSON terstruktur ke endpoint mitra (Data Sintetis).
            </p>
          </div>
          <button
            type="button"
            onClick={loadWebhooks}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 transition cursor-pointer shadow-2xs"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Segarkan Inbox
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-xs text-rose-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Memuat notifikasi webhook...
          </div>
        ) : webhooks.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-2 shadow-xs">
            <Webhook className="h-6 w-6 text-slate-400 mx-auto" />
            <div className="text-sm font-medium text-slate-700">
              Belum ada payload webhook yang dikirim
            </div>
            <p className="text-xs text-slate-500">
              Setujui order di halaman Triage untuk memicu pengiriman webhook
              otomatis ke mitra terpilih.
            </p>
          </div>
        ) : (
          <div className="space-y-3.5">
            {webhooks.map((item, idx) => {
              const manifestCode =
                item.manifest_code ||
                (typeof item.payload_json?.manifest_code === "string"
                  ? item.payload_json.manifest_code
                  : "—");
              const eventName =
                typeof item.payload_json?.event === "string"
                  ? item.payload_json.event
                  : "revolt.disposal_order.approved";
              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white border border-slate-200/90 p-5 space-y-3 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-sm font-bold text-slate-900">
                          {item.partner_name}
                        </span>
                        <span className="font-mono text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md font-semibold">
                          {manifestCode}
                        </span>
                        <span className="font-mono text-[11px] text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-md">
                          {eventName}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-1.5 font-mono">
                        {item.endpoint_url} ·{" "}
                        <span className="font-sans">
                          {new Date(item.created_at).toLocaleString("id-ID", {
                            timeZone: "Asia/Jakarta",
                          })}{" "}
                          WIB
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopyJson(item.id, item.payload_json)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition cursor-pointer"
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check className="h-3 w-3 text-emerald-600" />
                            Tersalin
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Salin JSON
                          </>
                        )}
                      </button>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        HTTP {item.http_status} OK
                      </span>
                    </div>
                  </div>

                  <details open={idx === 0}>
                    <summary className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer select-none">
                      Payload JSON Terkirim
                    </summary>
                    <pre className="mt-2 rounded-xl bg-slate-900 border border-slate-800 p-3.5 text-[12px] font-mono text-slate-100 overflow-x-auto">
                      {JSON.stringify(item.payload_json, null, 2)}
                    </pre>
                  </details>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
