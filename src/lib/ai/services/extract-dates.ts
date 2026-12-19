import { datesStageSchema } from "@/lib/ai/schemas/notice";
import { remapAnalysisPages, runGeminiStage } from "@/lib/ai/services/run-stage";
import type { PdfChunk } from "@/lib/domain/pdf-split";

export async function extractImportantDates(params: { userId: string; contestId: string; chunk: PdfChunk }) {
  const result = await runGeminiStage({
    ...params,
    operation: "extractImportantDates",
    instruction:
      "Extraia as datas importantes. Preserve horários quando existirem. Marque certainty como EXPECTED quando a data for apenas prevista. Não invente horários.",
    validate: (payload) => datesStageSchema.parse(payload),
  });
  return remapAnalysisPages(result, params.chunk);
}
