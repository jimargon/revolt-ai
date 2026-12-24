"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BatteryCharging,
  KeyRound,
  Loader2,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";

const DEMO_EMAIL = "bengkel.demo@revolt.ai";
const DEMO_PASSWORD = "ReVolt2026!";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function handleFillDemo() {
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setError(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });

      const json = await res.json();
      if (!res.ok || !json.ok) {
        setError(
          json?.error?.message ||
            "Gagal masuk. Periksa kembali kredensial Anda."
        );
        setLoading(false);
        return;
      }

      const params = new URLSearchParams(window.location.search);
      const nextParam = params.get("next");
      const safeNext =
        nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
          ? nextParam
          : null;
      router.push(safeNext || json?.data?.redirect_to || "/");
      router.refresh();
    } catch {
      setError("Koneksi gagal. Pastikan server berjalan dan coba lagi.");
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f6f8fb] text-slate-900 flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_rgba(16,185,129,0.10),_transparent_45%),radial-gradient(circle_at_bottom_left,_rgba(14,165,233,0.08),_transparent_45%)] pointer-events-none" />

      <div className="w-full max-w-md relative z-10">
        <div className="flex flex-col items-center text-center mb-6">
          <div className="h-12 w-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mb-3 shadow-md shadow-emerald-600/20">
            <BatteryCharging className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            ReVolt AI
          </h1>
          <p className="text-sm text-slate-600 mt-1 max-w-sm">
            Agen AI Orkestrasi <span className="italic">Second-Life</span> &amp;
            Daur Ulang Baterai EV Bekas
          </p>
          <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-3 py-1 text-xs font-medium text-amber-700">
            <Sparkles className="h-3.5 w-3.5" />
            Mode Demo Kompetisi · Data Sintetis
          </span>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200/90 p-6 shadow-xl shadow-slate-200/50">
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-900">
              Masuk Portal Bengkel EV
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Masuk untuk mengakses triage baterai, log agen AI, dan gerbang
              persetujuan Human-in-the-Loop (HITL).
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Email Bengkel
              </label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="bengkel.demo@revolt.ai"
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Kata Sandi
              </label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
              />
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold py-2.5 text-sm transition flex items-center justify-center gap-2 cursor-pointer shadow-sm"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memverifikasi...
                </>
              ) : (
                <>
                  <ShieldCheck className="h-4 w-4" />
                  Masuk ke Dashboard
                </>
              )}
            </button>
          </form>

          <div className="mt-4 pt-4 border-t border-slate-100 space-y-2">
            <button
              type="button"
              onClick={handleFillDemo}
              className="w-full rounded-xl bg-slate-100 hover:bg-slate-200/80 border border-slate-200 text-slate-700 font-medium py-2.5 text-xs transition flex items-center justify-center gap-2 cursor-pointer"
            >
              <KeyRound className="h-3.5 w-3.5 text-emerald-600" />
              Isi Kredensial Demo (1-Klik)
            </button>
            <Link
              href="/demo"
              className="w-full rounded-xl bg-emerald-50 hover:bg-emerald-100/80 border border-emerald-200 text-emerald-700 font-medium py-2 text-xs transition flex items-center justify-center gap-1.5"
            >
              <Zap className="h-3.5 w-3.5" />
              Masuk Langsung via /demo
            </Link>
            <p className="text-[11px] text-slate-500 text-center pt-1">
              Akun Demo: <code className="text-slate-700">{DEMO_EMAIL}</code> ·{" "}
              <code className="text-slate-700">{DEMO_PASSWORD}</code>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
