# ReVolt AI

> Mobilnya pensiun, baterainya belum tentu ikut pensiun.

**ReVolt AI** adalah agen AI orkestrasi second-life dan daur ulang baterai
mobil listrik bekas, dibuat oleh **Tim Walker** untuk **Tech League 2026**
cabang Software Development (Google Developer Group on Campus IPB University),
dengan tema **Agentic Era: Human-AI Collaboration in the Digital Economy**.

Agen menganalisis baterai kendaraan listrik bekas yang masuk ke bengkel,
menentukan jalurnya — dipakai lagi sebagai penyimpanan listrik
(Second-Life BESS), diperbaiki modulnya (Refurbish), atau dikarantina lalu
didaur ulang sebagai limbah B3 (Recycle B3) — mencocokkannya dengan mitra
penerima, menghitung nilai bersihnya, lalu **berhenti di gerbang persetujuan
teknisi manusia (Human-in-the-Loop)**. Tidak ada order yang dieksekusi
sebelum teknisi menyetujui.

Seluruh mitra, tarif, dan transaksi dalam aplikasi ini adalah **data
sintetis** untuk demonstrasi lomba.

## 1. Project Header

- **Nama produk:** ReVolt AI
- **Tim:** Walker
- **Lomba:** Tech League 2026 — Software Development
- **Tema:** Agentic Era: Human-AI Collaboration in the Digital Economy
- **Pengguna utama:** teknisi dan kepala bengkel servis mobil listrik
- **Status:** aplikasi web full-stack (backend + 5 halaman frontend Clean Modern Bento) selesai, teruji, dan live di Vercel
- **Live Demo (1-Klik Juri):** https://revolt-ai-eta.vercel.app/demo

## 2. Key Features

- **Agen AI dengan tool calling nyata.** Model Gemini
  (`gemini-3.5-flash-lite`) melalui Vercel AI SDK menjalankan tiga tool
  berurutan:
  1. `evaluate_battery_grade` — menentukan jalur, grade, safety flag,
     catatan risiko, dan alasan dari kondisi fisik serta State of Health
     (SoH) baterai.
  2. `query_offtaker_partners` — query nyata ke tabel mitra di Supabase,
     difilter jenis mitra dan kimia baterai yang diterima.
  3. `estimate_net_valuation` — menghitung nilai kotor, ongkos angkut, dan
     nilai bersih tiap mitra, lalu mengurutkannya dari nilai bersih
     tertinggi.
- **Gerbang persetujuan manusia (HITL).** Setelah analisis, order tersimpan
  berstatus `PENDING_APPROVAL`. Eksekusi (`execute_disposal_order`) hanya
  berjalan setelah teknisi menekan setujui. Teknisi juga dapat mengganti
  mitra dari daftar kandidat atau menolak order dengan alasan.
- **Konfirmasi keselamatan B3.** Bila safety flag aktif (misalnya baterai
  kembung/bocor), persetujuan ditolak backend sampai teknisi mengonfirmasi
  prosedur karantina, isolasi, dan pengemasan limbah B3.
- **Mode cadangan deterministik.** Bila Gemini belum diatur, error, timeout,
  kena batas pemakaian, atau tool tidak lengkap, backend menjalankan
  orkestrator deterministik yang sama. Mode ini dicatat jujur sebagai
  `fallback` pada jejak agen dan tidak pernah diklaim sebagai hasil Gemini.
- **Manifest PDF.** Order yang disetujui menghasilkan PDF Manifest Serah
  Terima (jsPDF) berlabel dokumen simulasi/data sintetis, lengkap dengan
  kode manifest, detail baterai, jalur, mitra, nilai bersih, approver,
  waktu WIB, dan pernyataan validasi Human-in-the-Loop.
- **Inbox webhook simulasi.** Persetujuan mencatat payload notifikasi ke
  tabel `webhook_logs` dengan status HTTP 200 agar dapat ditampilkan di
  halaman inbox mitra. Ini **simulasi**: payload tidak dikirim ke server
  mitra sungguhan.
- **Sesi demo.** Login demo dengan cookie sesi HTTP-only, plus rute `/demo`
  yang membuat sesi demo yang sama untuk QR poster dan tautan preview juri.
- **Aturan jalur lengkap.** Semua kombinasi kondisi fisik
  (`NORMAL`, `LOCAL_MODULE_ISSUE`, `SWELLING_OR_LEAK`) dan kelompok SoH
  menghasilkan jalur yang jelas. Baterai kembung/bocor selalu masuk
  Recycle B3 dengan wording karantina dan isolasi dulu sebelum daur ulang.
  Aturan SoH ini adalah **aturan simulasi** yang dapat dikonfigurasi di
  backend, bukan standar keselamatan resmi.

## 3. Tech Stack

- **Framework:** Next.js 16 (App Router), TypeScript, React 19
- **Styling & UI:** Tailwind CSS 4 + `lucide-react` (Clean Modern Bento / Light Mode)
- **Agen AI:** Vercel AI SDK (`ai` + `@ai-sdk/google`), model
  `gemini-3.5-flash-lite`
- **Database:** PostgreSQL via Supabase (`@supabase/supabase-js`), tanpa ORM
- **Validasi:** Zod
- **PDF:** jsPDF
- **Autentikasi:** cookie sesi demo HTTP-only bertanda tangan HMAC
- **Deployment:** Vercel Production (`https://revolt-ai-eta.vercel.app`)

Struktur utama:

```text
supabase/schema.sql          Skema 4 tabel + Row Level Security
supabase/seed.sql            6 mitra sintetis (2 per jalur)
src/proxy.ts                 Proteksi rute halaman dan API
src/app/page.tsx             Dashboard Ringkasan, Carbon Impact & Peta Koridor
src/app/login/page.tsx       Login portal bengkel (1-klik demo + /demo)
src/app/triage/page.tsx      Triage 12-modul, What-If Simulator, Agent Log & HITL
src/app/partners/page.tsx    Direktori mitra & arsip manifest PDF
src/app/webhook-inbox/page.tsx Simulasi inbox webhook mitra
src/app/demo/route.ts        Sesi demo untuk QR/preview juri
src/components/              AppShell, BatteryPackScanner, WhatIfSimulator, CorridorMap, HITL
src/app/api/                 API routes (auth, agent, orders, partners, webhooks)
src/lib/agent-tools.ts       Tiga tool agen
src/lib/agent-fallback.ts    Orkestrator cadangan deterministik
src/lib/manifest-pdf.ts      Generator PDF manifest
docs/api-contract.md         Kontrak API untuk frontend
tests/agent-rules.test.ts    Tes aturan jalur dan valuasi
```

Empat tabel database: `offtaker_partners`, `battery_assessments`,
`disposal_orders`, dan `webhook_logs`. Row Level Security aktif; browser
tidak mengakses tabel langsung — hanya API routes di server yang memakai
secret key setelah memeriksa sesi demo.

## 4. System Prerequisites

- Node.js 20 atau lebih baru dan npm
- Git
- Akun Supabase (proyek PostgreSQL kosong)
- API key Google Gemini dari Google AI Studio

## 5. Environment Variables

Salin `.env.example` menjadi `.env.local`, lalu isi nilainya. File
`.env.local` tidak boleh di-commit.

| Variabel | Keterangan |
| --- | --- |
| `GOOGLE_GENERATIVE_AI_API_KEY` | API key Gemini untuk agen AI |
| `NEXT_PUBLIC_SUPABASE_URL` | URL proyek Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Publishable key Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Secret key Supabase, **hanya untuk server**, jangan pernah diekspos ke browser |
| `DEMO_SESSION_SECRET` | Rahasia acak untuk menandatangani cookie sesi demo |

Jangan menulis nilai rahasia apa pun di kode, README, atau repository.
Buat `DEMO_SESSION_SECRET` baru yang acak untuk setiap lingkungan.

## 6. Getting Started

```bash
# 1. Clone repository
git clone https://github.com/jimargon/revolt-ai.git
cd revolt-ai

# 2. Pasang dependensi
npm install

# 3. Siapkan environment variable
cp .env.example .env.local
# lalu isi .env.local sesuai bagian Environment Variables
```

Siapkan database di Supabase:

1. Buat proyek Supabase baru.
2. Buka **SQL Editor**, jalankan seluruh isi `supabase/schema.sql`.
3. Jalankan seluruh isi `supabase/seed.sql` untuk memasukkan 6 mitra
   sintetis.

Jalankan aplikasi:

```bash
npm run dev
```

Buka `http://localhost:3000/demo` untuk masuk dengan sesi demo, atau
`http://localhost:3000/login` untuk login manual.

Pemeriksaan kualitas:

```bash
npm run test:agent   # tes aturan jalur dan valuasi agen
npm run lint         # ESLint
npm run build        # build produksi Next.js
```

## 7. Usage Example

Alur utama:

1. Teknisi memasukkan data diagnostik baterai (model mobil, kimia,
   kapasitas, SoH, jumlah siklus, kondisi fisik, kota bengkel).
2. `POST /api/agent/analyze` menjalankan agen Gemini dengan tiga tool,
   menyimpan asesmen, dan membuat order berstatus `PENDING_APPROVAL`.
3. Teknisi meninjau rekomendasi, log aktivitas agen, dan opsi mitra,
   lalu menyetujui (`POST /api/orders/approve`) atau menolak
   (`POST /api/orders/reject`) order.
4. Order yang disetujui mendapat kode manifest, tercatat di inbox webhook
   simulasi, dan PDF manifest dapat diunduh dari
   `GET /api/orders/[id]/manifest`.

Contoh request analisis (Preset A):

```json
{
  "vehicle_model": "Mobil EV SUV",
  "chemistry": "LFP",
  "capacity_kwh": 60,
  "soh_pct": 64,
  "cycle_count": 1450,
  "physical_status": "NORMAL",
  "workshop_city": "Bekasi"
}
```

Tiga preset uji yang sudah terbukti langsung dengan Supabase dan Gemini
asli:

| Preset | Kondisi | Hasil | Nilai bersih |
| --- | --- | --- | --- |
| A — Second-Life BESS | SUV, LFP, 60 kWh, SoH 64%, fisik normal, Bekasi | `SECOND_LIFE_BESS`, disetujui, manifest + webhook HTTP 200 + PDF | Rp19.218.000 |
| B — Refurbish Modul | Sedan, NMC, 50 kWh, SoH 68%, kerusakan satu modul, Bandung | `REFURBISH`, ditolak teknisi tanpa manifest | Rp19.120.000 |
| C — Recycle B3 | Hatchback, NMC, 45 kWh, SoH 48%, kembung/bocor, Bogor | `RECYCLE_B3`, safety flag aktif; approve tanpa konfirmasi keselamatan ditolak HTTP 422, setelah konfirmasi disetujui | Rp2.688.000 |

Kontrak API lengkap — semua endpoint, autentikasi, contoh request/response,
bentuk error, dan payload approve/reject — ada di
[docs/api-contract.md](docs/api-contract.md).

## 8. Demo Credentials

Akun demo tetap untuk juri dan pengujian:

- **Email:** `bengkel.demo@revolt.ai`
- **Password:** `ReVolt2026!`
- **Nama tampilan:** Teknisi Demo — Bengkel EV Nusantara (Sintetis)

Atau buka rute `/demo` untuk langsung masuk dengan sesi demo yang sama
tanpa mengetik kredensial. Rute ini dipakai untuk QR poster dan tautan
preview juri.

Catatan kejujuran demo:

- Seluruh mitra, tarif, dan transaksi adalah **data sintetis**.
- Webhook adalah **simulasi inbox**, bukan kiriman ke server mitra
  sungguhan.
- Aturan SoH adalah **aturan simulasi**, bukan standar keselamatan resmi;
  pemeriksaan baterai nyata memerlukan alat dan teknisi bersertifikat.
- PDF manifest adalah dokumen simulasi lomba, **bukan** dokumen
  pengangkutan limbah B3 resmi.

## 9. License & Acknowledgments

Proyek ini dilisensikan di bawah [MIT License](LICENSE).

Terima kasih kepada penyelenggara Tech League 2026 dan Google Developer
Group on Campus IPB University.

Pustaka dan layanan pihak ketiga yang digunakan: Next.js, React,
Tailwind CSS, Lucide React, Vercel AI SDK, Google Gemini, Supabase, Zod, dan jsPDF.

Sesuai aturan lomba, tim mendeklarasikan penggunaan **alat bantu AI**
untuk membantu penulisan kode backend, dokumentasi, dan debugging selama
periode pengerjaan. Seluruh keputusan produk, pengujian, dan tanggung
jawab akhir tetap berada pada tim Walker.
