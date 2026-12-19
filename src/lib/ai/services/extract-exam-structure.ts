import { examStageSchema } from "@/lib/ai/schemas/notice";
import { remapAnalysisPages, runGeminiStage } from "@/lib/ai/services/run-stage";
import type { PdfChunk } from "@/lib/domain/pdf-split";

export async function extractExamStructure(params: { userId: string; contestId: string; chunk: PdfChunk }) {
  const result = await runGeminiStage({
    ...params,
    operation: "extractExamStructure",
    instruction:
      "Extraia a estrutura das provas: etapas, disciplinas, pesos, quantidade de questões, critérios de aprovação e eliminação. Não invente pesos nem quantidades.",
    validate: (payload) => examStageSchema.parse(payload),
  });
  return remapAnalysisPages(result, params.chunk);
}
