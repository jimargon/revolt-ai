"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BatteryCharging,
  Building2,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  Sparkles,
  Webhook,
} from "lucide-react";

interface AppShellProps {
  children: React.ReactNode;
  userName?: string;
}

const NAV_ITEMS = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/triage", label: "Triage & Agen AI", icon: Activity },
  { href: "/partners", label: "Mitra & Manifest", icon: Building2 },
  { href: "/webhook-inbox", label: "Inbox Webhook", icon: Webhook },
];

export function AppShell({
  children,
  userName = "Teknisi Demo — Bengkel EV Nusantara (Sintetis)",
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();

  async function handleLogout() {
    try {
      const res = await fetch("/api/auth/logout", { method: "POST" });
      const json = await res.json().catch(() => null);
      router.push(json?.data?.redirect_to || "/login");
    } catch {
      router.push("/login");
    }
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[#f6f8fb] text-slate-900 flex flex-col md:flex-row">
      {/* Clean Light Sidebar (Stripe / Linear style) */}
      <aside className="w-full md:w-64 shrink-0 bg-white border-b md:border-b-0 md:border-r border-slate-200/80 flex flex-col justify-between">
        <div>
          <div className="p-4 md:p-5 border-b border-slate-200/80 flex items-center justify-between md:block">
            <Link href="/" className="flex items-center gap-3 group">
              <div className="h-10 w-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
                <BatteryCharging className="h-5 w-5" />
              </div>
              <div>
                <div className="font-bold text-slate-900 tracking-tight leading-none text-base">
                  ReVolt AI
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  EV Battery Orchestrator
                </div>
              </div>
            </Link>

            <span className="md:mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-amber-700">
              <Sparkles className="h-3 w-3" />
              Data Sintetis
            </span>
          </div>

          <nav className="p-2.5 md:p-3.5 flex md:flex-col gap-1 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname === item.href ||
                    pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition-all ${
                    isActive
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200/80 shadow-xs"
                      : "text-slate-600 hover:text-slate-900 hover:bg-slate-100/80 border border-transparent"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden md:block p-4 border-t border-slate-200/80 space-y-2.5">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-500 font-semibold flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              Akun Aktif
            </div>
            <div className="text-xs text-slate-800 font-medium mt-1.5 leading-snug">
              {userName}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 border border-slate-200 text-slate-600 py-2 text-xs font-medium transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="hidden md:flex items-center justify-between px-8 py-3 bg-white/80 backdrop-blur-md border-b border-slate-200/80 text-[11px] sticky top-0 z-20">
          <div className="flex items-center gap-2.5 text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-mono font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
              SISTEM ORKESTRASI AKTIF
            </span>
            <span>·</span>
            <span>Gerbang Kendali Human-in-the-Loop (HITL) Terkunci</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-500 font-mono">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
            <span>Simulasi Kepatuhan Limbah B3</span>
          </div>
        </header>

        <div className="md:hidden px-4 py-2 bg-white border-b border-slate-200 flex items-center justify-between text-xs">
          <span className="text-slate-700 truncate">{userName}</span>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 text-rose-600 font-medium shrink-0 ml-2"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>

        <div className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
