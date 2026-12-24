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
    <div className="min-h-screen bg-[#060e20] text-[#dae2fd] flex flex-col md:flex-row">
      {/* Persistent Left Navigation Rail (Stitch Dark-Tech) */}
      <aside className="w-full md:w-64 shrink-0 bg-[#0b1326] border-b md:border-b-0 md:border-r border-[#222a3d] flex flex-col justify-between">
        <div>
          <div className="p-4 md:p-5 border-b border-[#222a3d] flex items-center justify-between md:block">
            <Link href="/" className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center shadow-[0_0_20px_-4px_rgba(16,185,129,0.4)]">
                <BatteryCharging className="h-5 w-5 text-[#4edea3]" />
              </div>
              <div>
                <div className="font-semibold text-white tracking-tight leading-none text-base">
                  ReVolt AI
                </div>
                <div className="text-[11px] text-slate-400 mt-1">
                  EV Battery Orchestrator
                </div>
              </div>
            </Link>

            <span className="md:mt-3.5 inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 px-2.5 py-0.5 text-[11px] font-medium text-[#ffb95f]">
              <Sparkles className="h-3 w-3" />
              Data Sintetis
            </span>
          </div>

          <nav className="p-2.5 md:p-3.5 flex md:flex-col gap-1.5 overflow-x-auto">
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
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-medium whitespace-nowrap transition ${
                    isActive
                      ? "bg-[#10b981]/15 text-[#4edea3] border border-[#10b981]/35 shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-[#171f33] border border-transparent"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden md:block p-4 border-t border-[#222a3d] space-y-3">
          <div className="rounded-xl bg-[#131b2e] border border-[#222a3d] p-3">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Akun Aktif
            </div>
            <div className="text-xs text-slate-200 font-medium mt-1.5 leading-snug">
              {userName}
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#131b2e] hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/30 border border-[#222a3d] text-slate-300 py-2 text-xs font-medium transition cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col">
        {/* Top Orchestration Status Bar */}
        <header className="hidden md:flex items-center justify-between px-7 py-2.5 bg-[#0b1326]/80 border-b border-[#222a3d] text-[11px]">
          <div className="flex items-center gap-2 text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-mono text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 px-2.5 py-0.5 rounded-full">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              SISTEM ORKESTRASI AKTIF
            </span>
            <span>·</span>
            <span>Gerbang Kendali Human-in-the-Loop (HITL) Terkunci</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-400 font-mono">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>Simulasi Kepatuhan Limbah B3</span>
          </div>
        </header>

        <div className="md:hidden px-4 py-2 bg-[#0b1326] border-b border-[#222a3d] flex items-center justify-between text-xs">
          <span className="text-slate-300 truncate">{userName}</span>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1 text-rose-300 font-medium shrink-0 ml-2"
          >
            <LogOut className="h-3.5 w-3.5" />
            Keluar
          </button>
        </div>

        <div className="flex-1 p-4 md:p-7 max-w-7xl w-full mx-auto">
          {children}
        </div>
      </main>
    </div>
  );
}
