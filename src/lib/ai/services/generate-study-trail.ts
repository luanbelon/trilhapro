import { prisma } from "@/lib/db";
import { getAiProvider } from "@/lib/ai/gemini";
import { TRAIL_PROMPT_VERSION, TRAIL_SYSTEM_PROMPT } from "@/lib/ai/prompts/notice";
import { parseJsonObject, validateTrailGeneration } from "@/lib/ai/validate";
import type { TrailGeneration } from "@/lib/ai/schemas/notice";

export async function generateStudyTrail(params: {
  userId: string;
  contestId: string;
  payload: unknown;
}): Promise<TrailGeneration> {
  const provider = getAiProvider();
  const started = Date.now();
  try {
    const response = await provider.generateJson({
      system: TRAIL_SYSTEM_PROMPT,
      user: JSON.stringify(params.payload),
    });
    const trail = validateTrailGeneration(parseJsonObject(response.text));
    await prisma.aIUsageLog.create({
      data: {
        userId: params.userId,
        contestId: params.contestId,
        provider: provider.name,
        model: response.model,
        promptVersion: TRAIL_PROMPT_VERSION,
        operation: "generateStudyTrail",
        status: "success",
        durationMs: Date.now() - started,
        inputTokens: response.inputTokens,
        outputTokens: response.outputTokens,
        resultJson: trail,
      },
    });
    return trail;
  } catch (error) {
    await prisma.aIUsageLog.create({
      data: {
        userId: params.userId,
        contestId: params.contestId,
        provider: "gemini",
        model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
        promptVersion: TRAIL_PROMPT_VERSION,
        operation: "generateStudyTrail",
        status: "error",
        durationMs: Date.now() - started,
        errorMessage: error instanceof Error ? error.message.slice(0, 500) : "Falha ao gerar trilha",
      },
    });
    throw error;
  }
}
