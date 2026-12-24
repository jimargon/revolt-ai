import { jsPDF } from "jspdf";
import { PATHWAY_LABELS, type Pathway } from "./agent-rules";

export interface ManifestPdfData {
  manifest_code: string;
  approved_at: string;
  approved_by: string;
  vehicle_model: string;
  chemistry: string;
  capacity_kwh: number;
  soh_pct: number;
  cycle_count: number;
  physical_status: string;
  safety_flag: boolean;
  pathway: Pathway;
  partner_name: string;
  partner_city: string;
  net_value_idr: number;
}

const PHYSICAL_STATUS_LABELS: Record<string, string> = {
  NORMAL: "Normal",
  LOCAL_MODULE_ISSUE: "Kerusakan Modul Lokal",
  SWELLING_OR_LEAK: "Kembung / Bocor / Risiko Termal",
};

function formatIdr(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

function formatWib(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return `${new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date)} WIB`;
}

/**
 * Deterministic jsPDF manifest generator. Safe to call from a route handler;
 * it returns raw PDF bytes and does not touch the filesystem.
 */
export function generateManifestPdf(data: ManifestPdfData): Uint8Array {
  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const left = 18;
  const right = 192;
  let y = 18;

  const line = (text: string, size = 11, bold = false, gap = 7) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    const wrapped = doc.splitTextToSize(text, right - left) as string[];
    doc.text(wrapped, left, y);
    y += gap * wrapped.length;
  };

  const field = (label: string, value: string) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(11);
    doc.text(`${label}:`, left, y);
    doc.setFont("helvetica", "normal");
    const wrapped = doc.splitTextToSize(value, 112) as string[];
    doc.text(wrapped, 78, y);
    y += 7 * wrapped.length;
  };

  line("MANIFEST SERAH TERIMA BATERAI EV BEKAS - REVOLT AI", 15, true, 9);
  line("DOKUMEN SIMULASI - DATA SINTETIS", 11, true);
  field("Kode Manifest", data.manifest_code);
  field("Tanggal Persetujuan", formatWib(data.approved_at));
  y += 3;

  line("Detail Aset Baterai", 13, true, 8);
  field("Model Mobil", data.vehicle_model);
  field("Kimia Baterai", data.chemistry);
  field("Kapasitas Pack", `${data.capacity_kwh} kWh`);
  field("State of Health (SoH)", `${data.soh_pct}%`);
  field("Jumlah Siklus", data.cycle_count.toLocaleString("id-ID"));
  field(
    "Kondisi Fisik",
    PHYSICAL_STATUS_LABELS[data.physical_status] ?? data.physical_status,
  );
  field(
    "Safety Flag B3",
    data.safety_flag ? "Aktif - wajib prosedur isolasi dan pengemasan B3" : "Tidak aktif",
  );
  y += 3;

  line("Detail Jalur dan Mitra", 13, true, 8);
  field("Jalur Terpilih", PATHWAY_LABELS[data.pathway]);
  field("Nama Mitra", data.partner_name);
  field("Kota Mitra", data.partner_city);
  field("Estimasi Nilai Bersih", formatIdr(data.net_value_idr));
  y += 3;

  line("Jejak Validasi Human-in-the-Loop", 13, true, 8);
  field("Nama Approver", data.approved_by);
  field("Waktu Persetujuan", formatWib(data.approved_at));
  line(
    "Pernyataan: Rekomendasi agen AI telah ditinjau dan disetujui secara eksplisit oleh teknisi manusia sebelum order dieksekusi. Dokumen ini adalah simulasi lomba dengan data sintetis dan bukan dokumen pengangkutan limbah B3 resmi.",
    11,
    false,
    7,
  );

  return new Uint8Array(doc.output("arraybuffer"));
}

export function generateManifestPdfBlob(data: ManifestPdfData): Blob {
  const bytes = generateManifestPdf(data);
  return new Blob([bytes.buffer as ArrayBuffer], {
    type: "application/pdf",
  });
}
