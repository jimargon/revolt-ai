import { createGoogle } from "@ai-sdk/google";
import { generateText, stepCountIs, tool } from "ai";
import { z } from "zod";
import {
  formatIdr,
  makeTraceStep,
  runDeterministicAgent,
  type AgentAnalysisResult,
  type AgentTraceStep,
  type BatteryAnalysisInput,
} from "@/lib/agent-fallback";
import {
  estimateNetValuation,
  evaluateBatteryGrade,
  queryOfftakerPartners,
  type BatteryGradeResult,
  type OfftakerPartner,
  type PartnerOption,
} from "@/lib/agent-tools";

const GEMINI_MODEL = "gemini-3.5-flash-lite";
const GEMINI_TIMEOUT_MS = 25_000;

function fallbackReasonFor(error: unknown): string {
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error);

  if (message.includes("429") || message.includes("rate limit") || message.includes("quota")) {
    return "Gemini mencapai batas pemakaian, sehingga analisis diselesaikan dengan mode cadangan deterministik.";
  }
  if (
    message.includes("timeout") ||
    message.includes("timed out") ||
    message.includes("abort")
  ) {
    return "Gemini tidak merespons dalam batas waktu, sehingga analisis diselesaikan dengan mode cadangan deterministik.";
  }
  if (message.includes("tool")) {
    return "Gemini tidak menyelesaikan tiga tool secara berurutan, sehingga analisis diselesaikan dengan mode cadangan deterministik.";
  }
  return "Gemini tidak dapat menyelesaikan analisis, sehingga analisis diselesaikan dengan mode cadangan deterministik.";
}

async function runGeminiAgent(
  input: BatteryAnalysisInput,
  apiKey: string,
): Promise<AgentAnalysisResult> {
  const trace: AgentTraceStep[] = [];
  let grade: BatteryGradeResult | null = null;
  let partners: OfftakerPartner[] | null = null;
  let partnerOptions: PartnerOption[] | null = null;

  const tools = {
    evaluate_battery_grade: tool({
      description:
        "Menentukan jalur baterai, label grade, safety flag, catatan risiko, dan ringkasan alasan dengan aturan deterministik ReVolt AI.",
      inputSchema: z.object({
        soh_pct: z.number(),
        cycle_count: z.number().int(),
        chemistry: z.enum(["LFP", "NMC"]),
        physical_status: z.enum([
          "NORMAL",
          "LOCAL_MODULE_ISSUE",
          "SWELLING_OR_LEAK",
        ]),
      }),
      execute: async (toolInput) => {
        if (grade) {
          throw new Error("Tool evaluate_battery_grade dipanggil lebih dari sekali.");
        }
        if (
          toolInput.soh_pct !== input.soh_pct ||
          toolInput.cycle_count !== input.cycle_count ||
          toolInput.chemistry !== input.chemistry ||
          toolInput.physical_status !== input.physical_status
        ) {
          throw new Error("Input tool evaluate_battery_grade tidak sama dengan data formulir.");
        }

        const startedAt = new Date();
        grade = evaluateBatteryGrade(toolInput);
        trace.push(
          makeTraceStep({
            step: 1,
            tool: "evaluate_battery_grade",
            mode: "gemini",
            summary: `Jalur ${grade.grade_label} ditentukan dari SoH ${input.soh_pct}% dan kondisi fisik baterai.`,
            output: grade,
            startedAt,
          }),
        );
        return grade;
      },
    }),

    query_offtaker_partners: tool({
      description:
        "Mengquery mitra nyata dari tabel offtaker_partners di Supabase berdasarkan jalur dan kimia baterai.",
      inputSchema: z.object({
        pathway: z.enum(["SECOND_LIFE_BESS", "REFURBISH", "RECYCLE_B3"]),
        chemistry: z.enum(["LFP", "NMC"]),
        capacity_kwh: z.number(),
        workshop_city: z.string(),
      }),
      execute: async (toolInput) => {
        if (!grade) {
          throw new Error("Tool query_offtaker_partners dipanggil sebelum evaluate_battery_grade.");
        }
        if (partners) {
          throw new Error("Tool query_offtaker_partners dipanggil lebih dari sekali.");
        }
        if (
          toolInput.pathway !== grade.pathway ||
          toolInput.chemistry !== input.chemistry ||
          toolInput.capacity_kwh !== input.capacity_kwh ||
          toolInput.workshop_city !== input.workshop_city
        ) {
          throw new Error("Input tool query_offtaker_partners tidak sama dengan hasil grade dan data formulir.");
        }

        const startedAt = new Date();
        partners = await queryOfftakerPartners({
          pathway: toolInput.pathway,
          chemistry: toolInput.chemistry,
        });
        trace.push(
          makeTraceStep({
            step: 2,
            tool: "query_offtaker_partners",
            mode: "gemini",
            summary: `${partners.length} mitra ${grade.grade_label} yang menerima kimia ${input.chemistry} ditemukan di Supabase.`,
            output: partners,
            startedAt,
          }),
        );
        return partners;
      },
    }),

    estimate_net_valuation: tool({
      description:
        "Menghitung nilai kotor, ongkos angkut, dan nilai bersih setiap mitra dari database, lalu mengurutkannya dari nilai bersih tertinggi.",
      inputSchema: z.object({
        capacity_kwh: z.number(),
        soh_pct: z.number(),
        workshop_city: z.string(),
        pathway: z.enum(["SECOND_LIFE_BESS", "REFURBISH", "RECYCLE_B3"]),
      }),
      execute: async (toolInput) => {
        if (!grade || !partners) {
          throw new Error("Tool estimate_net_valuation dipanggil sebelum grade dan query mitra selesai.");
        }
        if (partnerOptions) {
          throw new Error("Tool estimate_net_valuation dipanggil lebih dari sekali.");
        }
        if (
          toolInput.capacity_kwh !== input.capacity_kwh ||
          toolInput.soh_pct !== input.soh_pct ||
          toolInput.workshop_city !== input.workshop_city ||
          toolInput.pathway !== grade.pathway
        ) {
          throw new Error("Input tool estimate_net_valuation tidak sama dengan hasil tool sebelumnya dan data formulir.");
        }

        const startedAt = new Date();
        // Partner prices always come from the database rows captured by
        // query_offtaker_partners, never from model-generated partner data.
        partnerOptions = estimateNetValuation({
          capacity_kwh: input.capacity_kwh,
          soh_pct: input.soh_pct,
          workshop_city: input.workshop_city,
          partners,
        });
        const recommended = partnerOptions[0];
        trace.push(
          makeTraceStep({
            step: 3,
            tool: "estimate_net_valuation",
            mode: "gemini",
            summary: recommended
              ? `Nilai bersih tertinggi ${formatIdr(recommended.net_value_idr)} dari ${recommended.name}. Menunggu persetujuan teknisi (HITL).`
              : "Tidak ada mitra yang cocok. Menunggu peninjauan teknisi (HITL).",
            output: partnerOptions,
            startedAt,
          }),
        );
        return partnerOptions;
      },
    }),
  };

  const google = createGoogle({ apiKey });
  const result = await generateText({
    model: google(GEMINI_MODEL),
    tools,
    toolChoice: "required",
    stopWhen: stepCountIs(5),
    maxRetries: 0,
    timeout: GEMINI_TIMEOUT_MS,
    temperature: 0,
    system:
      "Anda adalah agen orkestrasi ReVolt AI. Anda wajib memanggil tepat tiga tool secara berurutan: evaluate_battery_grade, query_offtaker_partners, lalu estimate_net_valuation. Gunakan persis data formulir yang diberikan. Jangan mengarang mitra, harga, atau hasil tool. Setelah tiga tool selesai, berhenti dan berikan ringkasan singkat Bahasa Indonesia bahwa rekomendasi menunggu persetujuan teknisi (HITL). Jangan mengeksekusi order.",
    prompt: [
      "Analisis baterai mobil listrik bekas berikut dengan tiga tool yang tersedia, secara berurutan.",
      `Model mobil: ${input.vehicle_model}`,
      `Kimia: ${input.chemistry}`,
      `Kapasitas pack: ${input.capacity_kwh} kWh`,
      `SoH: ${input.soh_pct}%`,
      `Jumlah siklus: ${input.cycle_count}`,
      `Kondisi fisik: ${input.physical_status}`,
      `Kota bengkel: ${input.workshop_city}`,
      input.notes ? `Catatan tambahan: ${input.notes}` : "Catatan tambahan: tidak ada",
    ].join("\n"),
  });

  const calledTools = result.toolResults.map((toolResult) => toolResult.toolName);
  const expectedTools = [
    "evaluate_battery_grade",
    "query_offtaker_partners",
    "estimate_net_valuation",
  ];

  if (
    !grade ||
    !partners ||
    !partnerOptions ||
    calledTools.length !== expectedTools.length ||
    expectedTools.some((toolName, index) => calledTools[index] !== toolName)
  ) {
    throw new Error("Tool Gemini tidak lengkap atau tidak berurutan.");
  }

  return {
    mode: "gemini",
    fallback_reason: null,
    grade,
    partners,
    partner_options: partnerOptions,
    trace,
    model_summary: result.text.trim() || null,
  };
}

/**
 * Runs Gemini tool calling when configured. Any Gemini failure falls back to
 * the deterministic orchestrator; database failures still surface as errors
 * because the fallback needs the same real partner query.
 */
export async function runAgentAnalysis(
  input: BatteryAnalysisInput,
): Promise<AgentAnalysisResult> {
  const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim();

  if (!apiKey) {
    return runDeterministicAgent(
      input,
      "GOOGLE_GENERATIVE_AI_API_KEY belum diatur, sehingga analisis diselesaikan dengan mode cadangan deterministik.",
    );
  }

  try {
    return await runGeminiAgent(input, apiKey);
  } catch (error) {
    console.error(
      "[revolt-ai-backend] Gemini gagal, memakai fallback deterministik:",
      error instanceof Error ? error.message : "error tidak dikenal",
    );
    return runDeterministicAgent(input, fallbackReasonFor(error));
  }
}
