import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "ReVolt AI — Orkestrasi Second-Life & Daur Ulang Baterai EV",
  description:
    "Agen AI otonom dengan Human-in-the-Loop (HITL) untuk menentukan jalur Second-Life BESS, Refurbish, atau Recycle B3 baterai kendaraan listrik bekas.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-[#f6f8fb] text-slate-900">
        {children}
      </body>
    </html>
  );
}
