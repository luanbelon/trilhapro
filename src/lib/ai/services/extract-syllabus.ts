import { syllabusStageSchema } from "@/lib/ai/schemas/notice";
import { remapAnalysisPages, runGeminiStage } from "@/lib/ai/services/run-stage";
import type { PdfChunk } from "@/lib/domain/pdf-split";

export async function extractSyllabus(params: { userId: string; contestId: string; chunk: PdfChunk }) {
  const result = await runGeminiStage({
    ...params,
    operation: "extractSyllabus",
    instruction:
      "Extraia o conteúdo programático completo, preservando a redação original e a hierarquia. Não misture conteúdos de cargos diferentes e não acrescente tópicos ausentes.",
    validate: (payload) => syllabusStageSchema.parse(payload),
  });
  return remapAnalysisPages(result, params.chunk);
}
