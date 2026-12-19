import { positionsStageSchema } from "@/lib/ai/schemas/notice";
import { remapAnalysisPages, runGeminiStage } from "@/lib/ai/services/run-stage";
import type { PdfChunk } from "@/lib/domain/pdf-split";

export async function extractPositions(params: { userId: string; contestId: string; chunk: PdfChunk }) {
  const result = await runGeminiStage({
    ...params,
    operation: "extractPositions",
    instruction:
      "Extraia todos os cargos, áreas, requisitos, remunerações, benefícios e vagas. Não some vagas reservadas já incluídas no total e não transforme cadastro de reserva em vaga imediata.",
    validate: (payload) => positionsStageSchema.parse(payload),
  });
  return remapAnalysisPages(result, params.chunk);
}
