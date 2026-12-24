# Kontrak API ReVolt AI untuk Frontend

Dokumen ini adalah pegangan integrasi frontend Surya dengan backend Azis.
Semua teks yang ditampilkan ke pengguna memakai Bahasa Indonesia. Semua
mitra, tarif, dan transaksi adalah **data sintetis**.

## Aturan umum

- Base URL lokal: `http://localhost:3000`
- Semua endpoint JSON memakai cookie sesi `revolt_session` (HTTP-only).
  Frontend cukup memakai `fetch` dari origin yang sama; jangan membaca atau
  menyimpan cookie secara manual.
- Respons sukses:

```json
{
  "ok": true,
  "data": {}
}
```

- Respons error:

```json
{
  "ok": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Data yang dikirim belum valid. Periksa kembali isian formulir.",
    "details": [
      { "field": "soh_pct", "message": "SoH tidak boleh lebih dari 100%." }
    ]
  }
}
```

- `401 UNAUTHORIZED`: sesi belum aktif. Arahkan pengguna ke `/login` atau
  tautan `/demo`.
- `400 VALIDATION_ERROR` / `INVALID_JSON`: isian belum valid.
- `404 ORDER_NOT_FOUND`: order tidak ditemukan.
- `409 ORDER_ALREADY_DECIDED`: order sudah disetujui/ditolak; muat ulang data.
- `422 SAFETY_CONFIRMATION_REQUIRED`: Safety Flag B3 aktif, tetapi checkbox
  keselamatan belum dicentang.
- `500 INTERNAL_ERROR`: backend/database bermasalah; tampilkan `error.message`.

## Autentikasi demo

### `GET /demo`

Membuat sesi demo yang sama dengan login, lalu redirect ke `/`.
Gunakan URL ini untuk QR poster dan tautan preview juri.

### `POST /api/auth/login`

Request:

```json
{
  "email": "bengkel.demo@revolt.ai",
  "password": "ReVolt2026!"
}
```

Response `200`:

```json
{
  "ok": true,
  "data": {
    "user": {
      "email": "bengkel.demo@revolt.ai",
      "name": "Teknisi Demo — Bengkel EV Nusantara (Sintetis)"
    },
    "redirect_to": "/"
  }
}
```

### `POST /api/auth/logout`

Menghapus cookie sesi. Response berisi `message` dan
`redirect_to: "/login"`.

Halaman `/`, `/triage`, `/partners`, dan `/webhook-inbox` dilindungi backend.
Tanpa sesi, halaman redirect ke `/login?next=<path>` dan API mengembalikan
JSON `401`.

## Analisis agen

### `POST /api/agent/analyze`

Membutuhkan sesi. Backend menjalankan Gemini (`gemini-3.5-flash-lite`) dengan
tiga tool berurutan:

1. `evaluate_battery_grade`
2. `query_offtaker_partners` (query nyata ke Supabase)
3. `estimate_net_valuation`

Bila Gemini belum diatur, error, timeout, kena batas pemakaian, atau tool
tidak lengkap/berurutan, backend menjalankan orkestrator deterministik yang
sama. Field `mode` akan bernilai `"fallback"` dan `fallback_reason` terisi.
Mode fallback tidak pernah diklaim sebagai Gemini.

Setelah analisis, backend menyimpan asesmen dan order berstatus
`PENDING_APPROVAL`. **Order belum dieksekusi** sampai teknisi menyetujui
melalui gerbang HITL.

#### Request

```json
{
  "vehicle_model": "Mobil EV SUV",
  "chemistry": "LFP",
  "capacity_kwh": 60,
  "soh_pct": 64,
  "cycle_count": 1450,
  "physical_status": "NORMAL",
  "workshop_city": "Bekasi",
  "notes": "Catatan tambahan opsional"
}
```

Nilai yang diterima:

- `chemistry`: `LFP` atau `NMC`
- `physical_status`: `NORMAL`, `LOCAL_MODULE_ISSUE`, atau
  `SWELLING_OR_LEAK`
- `capacity_kwh`: angka lebih dari 0
- `soh_pct`: 0 sampai 100
- `cycle_count`: bilangan bulat 0 atau lebih
- `notes`: opsional, boleh kosong/null

#### Tiga preset uji

Preset A — Second-Life BESS:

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

Hasil yang diharapkan: jalur `SECOND_LIFE_BESS`, `safety_flag: false`,
rekomendasi PT Surya Daya BESS (Sintetis), nilai bersih Rp19.218.000.

Preset B — Refurbish Modul:

```json
{
  "vehicle_model": "Mobil EV Sedan",
  "chemistry": "NMC",
  "capacity_kwh": 50,
  "soh_pct": 68,
  "cycle_count": 1100,
  "physical_status": "LOCAL_MODULE_ISSUE",
  "workshop_city": "Bandung"
}
```

Hasil yang diharapkan: jalur `REFURBISH`, `safety_flag: false`, rekomendasi
Sentra Rekondisi Sel EV Bandung (Sintetis), nilai bersih Rp19.120.000.

Preset C — Recycle B3 (Safety Flag):

```json
{
  "vehicle_model": "Mobil EV Hatchback",
  "chemistry": "NMC",
  "capacity_kwh": 45,
  "soh_pct": 48,
  "cycle_count": 2100,
  "physical_status": "SWELLING_OR_LEAK",
  "workshop_city": "Bogor"
}
```

Hasil yang diharapkan: jalur `RECYCLE_B3`, `safety_flag: true`, rekomendasi
PT Hijau Mineral Daur Ulang B3 (Sintetis), nilai bersih Rp2.688.000.
Tombol setujui wajib terkunci sampai checkbox keselamatan dicentang.

#### Response `201` (ringkas)

```json
{
  "ok": true,
  "data": {
    "mode": "gemini",
    "fallback_reason": null,
    "model_summary": "Rekomendasi menunggu persetujuan teknisi (HITL).",
    "assessment": {
      "id": "00000000-0000-4000-8000-000000000001",
      "vehicle_model": "Mobil EV SUV",
      "chemistry": "LFP",
      "capacity_kwh": 60,
      "soh_pct": 64,
      "cycle_count": 1450,
      "physical_status": "NORMAL",
      "workshop_city": "Bekasi",
      "notes": null,
      "recommended_pathway": "SECOND_LIFE_BESS",
      "safety_flag": false,
      "agent_reasoning": "Kondisi fisik normal dengan SoH 64%...",
      "agent_trace_json": {
        "mode": "gemini",
        "fallback_reason": null,
        "model": "gemini-3.5-flash-lite",
        "steps": []
      },
      "created_at": "2026-12-24T14:00:00.000Z"
    },
    "order": {
      "id": "00000000-0000-4000-8000-000000000002",
      "assessment_id": "00000000-0000-4000-8000-000000000001",
      "partner_id": "00000000-0000-4000-8000-000000000003",
      "candidate_options_json": [],
      "net_value_idr": 19218000,
      "status": "PENDING_APPROVAL",
      "safety_confirmed": false,
      "approved_by": null,
      "rejection_reason": null,
      "manifest_code": null,
      "approved_at": null,
      "manifest_download_url": null
    },
    "recommendation": {
      "pathway": "SECOND_LIFE_BESS",
      "grade_label": "Second-Life BESS",
      "safety_flag": false,
      "risk_note": "Tidak ada kerusakan fisik yang dilaporkan...",
      "reasoning_summary": "Kondisi fisik normal dengan SoH 64%...",
      "recommended_partner_id": "00000000-0000-4000-8000-000000000003",
      "recommended_net_value_idr": 19218000,
      "status": "PENDING_APPROVAL",
      "message": "Analisis selesai dan berhenti di gerbang persetujuan teknisi (HITL). Order belum dieksekusi."
    },
    "partner_options": [
      {
        "partner_id": "00000000-0000-4000-8000-000000000003",
        "id": "00000000-0000-4000-8000-000000000003",
        "name": "PT Surya Daya BESS (Sintetis)",
        "partner_type": "SECOND_LIFE_BESS",
        "accepted_chemistry": ["LFP", "NMC"],
        "city": "Bekasi",
        "rate_per_kwh_idr": 520000,
        "logistics_base_fee_idr": 750000,
        "webhook_endpoint": "https://example.invalid/webhooks/surya-daya-bess",
        "gross_value_idr": 19968000,
        "logistics_fee_idr": 750000,
        "net_value_idr": 19218000,
        "is_recommended": true
      }
    ],
    "agent_trace": [
      {
        "step": 1,
        "tool": "evaluate_battery_grade",
        "status": "completed",
        "mode": "gemini",
        "summary": "Jalur Second-Life BESS ditentukan...",
        "output": {},
        "started_at": "2026-12-24T14:00:00.000Z",
        "completed_at": "2026-12-24T14:00:01.000Z"
      }
    ],
    "agent_log": []
  }
}
```

Catatan frontend:

- `agent_log` sama dengan `agent_trace`; pakai salah satu untuk Live Agent
  Activity Log.
- `partner_options` sudah terurut dari `net_value_idr` tertinggi.
- Radio mitra memakai `partner_id`.
- Tampilkan `gross_value_idr`, `logistics_fee_idr`, dan `net_value_idr`.
- Simpan `data.order.id` untuk approve/reject.
- Bila `mode: "fallback"`, tampilkan label jujur seperti
  “Mode cadangan deterministik” dan `fallback_reason` bila perlu.

## Dashboard dan riwayat order

### `GET /api/orders`

Membutuhkan sesi. Response:

```json
{
  "ok": true,
  "data": {
    "summary": {
      "total_analyzed": 3,
      "pending_approval": 1,
      "approved": 1,
      "rejected": 1,
      "total_circular_value_idr": 19218000
    },
    "kpi": {},
    "pathway_distribution": {
      "SECOND_LIFE_BESS": 1,
      "REFURBISH": 1,
      "RECYCLE_B3": 1
    },
    "orders": [
      {
        "id": "00000000-0000-4000-8000-000000000002",
        "status": "APPROVED",
        "manifest_code": "RV-MNF-20261224-AB12",
        "net_value_idr": 19218000,
        "assessment": {},
        "partner": {},
        "candidate_options_json": [],
        "manifest_download_url": "/api/orders/00000000-0000-4000-8000-000000000002/manifest"
      }
    ]
  }
}
```

`kpi` sama dengan `summary`. Setiap order sudah digabung dengan
`assessment` dan `partner`. Status tampil:

- `PENDING_APPROVAL` → Menunggu HITL
- `APPROVED` → Disetujui
- `REJECTED` → Ditolak

## Gerbang HITL

### `POST /api/orders/approve`

Membutuhkan sesi. `selected_partner_id` boleh dikosongkan untuk memakai
rekomendasi agen, atau diisi `partner_id` lain dari `partner_options`
(fitur Ganti Mitra). Mitra di luar kandidat ditolak backend.

```json
{
  "order_id": "00000000-0000-4000-8000-000000000002",
  "selected_partner_id": "00000000-0000-4000-8000-000000000003",
  "safety_confirmed": true
}
```

Aturan:

- Hanya order `PENDING_APPROVAL` yang dapat disetujui.
- Bila `safety_flag: true`, `safety_confirmed` wajib `true`.
- Backend mengubah status menjadi `APPROVED`, menyimpan mitra terpilih,
  nilai bersih opsi terpilih, approver dari sesi, waktu persetujuan,
  `safety_confirmed`, dan kode manifest `RV-MNF-YYYYMMDD-XXXX`.
- Backend mencatat payload ke inbox webhook simulasi dengan HTTP 200.
  Payload tidak dikirim ke server mitra sungguhan.

Response berisi `order`, `manifest`, `webhook_log`, `webhook_error`, dan
`message`. Tombol unduh memakai `manifest.download_url`.

### `POST /api/orders/reject`

```json
{
  "order_id": "00000000-0000-4000-8000-000000000002",
  "rejection_reason": "Ditahan untuk inspeksi lanjutan oleh teknisi."
}
```

Hanya order `PENDING_APPROVAL` yang dapat ditolak. Backend mengubah status
menjadi `REJECTED`, menyimpan alasan, dan tidak membuat webhook/manifest.
Field `reason` juga diterima sebagai alias, tetapi frontend sebaiknya memakai
`rejection_reason`.

## Unduh PDF manifest

### `GET /api/orders/[id]/manifest`

Tambahan backend agar tombol unduh benar-benar bekerja. Membutuhkan sesi dan
hanya untuk order `APPROVED`. Response adalah file PDF
(`application/pdf`) dengan nama `<kode-manifest>.pdf`, label
“DOKUMEN SIMULASI - DATA SINTETIS”, detail baterai, jalur, mitra, nilai
bersih, approver, waktu WIB, dan pernyataan Human-in-the-Loop.

Frontend dapat memakai tautan biasa:

```tsx
<a href={order.manifest_download_url}>Unduh PDF Manifest Serah Terima</a>
```

Order yang belum disetujui mengembalikan `409 MANIFEST_NOT_AVAILABLE`.

## Direktori mitra

### `GET /api/partners`

Filter opsional:

```text
GET /api/partners
GET /api/partners?partner_type=SECOND_LIFE_BESS
GET /api/partners?chemistry=LFP
GET /api/partners?partner_type=RECYCLE_B3&chemistry=NMC
```

Response berisi `partners`, `total`, dan `data_label: "Data Sintetis"`.
Setiap mitra berisi `id`, `name`, `partner_type`, `accepted_chemistry`,
`city`, `rate_per_kwh_idr`, `logistics_base_fee_idr`,
`webhook_endpoint`, `license_note`, dan `created_at`.

## Inbox webhook simulasi

### `GET /api/webhooks?limit=50`

`limit` opsional, 1 sampai 100, bawaan 50. Data terbaru tampil lebih dulu.
Setiap item berisi `id`, `order_id`, `partner_name`, `endpoint_url`,
`manifest_code`, `payload_json`, `http_status`, `created_at`,
`simulation: true`, dan `data_label`.

Ini adalah **simulasi inbox webhook mitra**: payload dicatat di database
agar dapat ditampilkan ke juri, bukan dikirim ke server mitra sungguhan.
