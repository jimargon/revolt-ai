import type { NextRequest } from "next/server";
import { z } from "zod";
import {
  isErrorResponse,
  jsonError,
  jsonOk,
  requireSession,
  serverError,
} from "@/lib/api";
import { listOfftakerPartners } from "@/lib/agent-tools";

const querySchema = z.object({
  partner_type: z
    .enum(["SECOND_LIFE_BESS", "REFURBISH", "RECYCLE_B3"])
    .optional(),
  chemistry: z.enum(["LFP", "NMC"]).optional(),
});

export async function GET(request: NextRequest) {
  const session = requireSession(request);
  if (isErrorResponse(session)) {
    return session;
  }

  const parsed = querySchema.safeParse({
    partner_type:
      request.nextUrl.searchParams.get("partner_type") ?? undefined,
    chemistry: request.nextUrl.searchParams.get("chemistry") ?? undefined,
  });

  if (!parsed.success) {
    return jsonError(
      400,
      "VALIDATION_ERROR",
      "Filter mitra belum valid. Gunakan partner_type dan chemistry sesuai kontrak API.",
      parsed.error.issues.map((issue) => ({
        field: issue.path.join("."),
        message: issue.message,
      })),
    );
  }

  try {
    const partners = await listOfftakerPartners({
      partnerType: parsed.data.partner_type,
      chemistry: parsed.data.chemistry,
    });

    return jsonOk({
      partners,
      total: partners.length,
      data_label: "Data Sintetis",
    });
  } catch (error) {
    return serverError(
      error,
      "Direktori mitra belum dapat dimuat. Periksa koneksi Supabase dan konfigurasi server.",
    );
  }
}
