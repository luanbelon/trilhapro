import { generalStageSchema } from "@/lib/ai/schemas/notice";
import { remapAnalysisPages, runGeminiStage } from "@/lib/ai/services/run-stage";
import type { PdfChunk } from "@/lib/domain/pdf-split";

export async function analyzeNotice(params: { userId: string; contestId: string; chunk: PdfChunk }) {
  const result = await runGeminiStage({
    ...params,
    operation: "analyzeNotice",
    instruction:
      "Identifique as informações gerais do concurso, pontos de atenção, inconsistências e avalie se o documento é um edital de concurso público.",
    validate: (payload) => generalStageSchema.parse(payload),
  });
  return remapAnalysisPages(result, params.chunk);
}
