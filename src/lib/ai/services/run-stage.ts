import { prisma } from "@/lib/db";
import { getAiProvider } from "@/lib/ai/gemini";
import { NOTICE_PROMPT_VERSION, NOTICE_SYSTEM_PROMPT } from "@/lib/ai/prompts/notice";
import { parseJsonObject } from "@/lib/ai/validate";
import { withBackoff } from "@/lib/ai/retry";
import { remapSourcePage, type PdfChunk } from "@/lib/domain/pdf-split";

type SourceLike = { page: number | null; item: string | null; annex: string | null } | null;

function remapSource(source: SourceLike, chunk: PdfChunk): SourceLike {
  if (!source) return source;
  return { ...source, page: remapSourcePage(source.page, chunk.startPage, chunk.endPage) };
}

export async function runGeminiStage<T>(params: {
  userId: string;
  contestId: string;
  operation: string;
  instruction: string;
  chunk: PdfChunk;
  validate: (payload: unknown) => T;
}): Promise<T> {
  const provider = getAiProvider();
  const started = Date.now();
  try {
    const response = await withBackoff(() =>
      provider.generateJson({
        system: NOTICE_SYSTEM_PROMPT,
        user: `${params.instruction}

Este trecho corresponde às páginas originais ${params.chunk.startPage} a ${params.chunk.endPage} do edital.
Quando informar source.page, use o número da página original do documento completo, não o número da página dentro do trecho.
Retorne exclusivamente o JSON pedido.`,
        pdfBytes: params.chunk.bytes,
        pdfMimeType: "application/pdf",
      }),
    );
    const validated = params.validate(parseJsonObject(response.text));
    await prisma.aIUsageLog.create({
      data: {
        userId: params.userId,
        contestId: params.contestId,
        provider: provider.name,
        model: response.model,
        promptVersion: NOTICE_PROMPT_VERSION,
        operation: params.operation,
        status: "success",
        durationMs: Date.now() - started,
        inputTokens: response.inputTokens,
        outputTokens: response.outputTokens,
        resultJson: validated as object,
      },
    });
    return validated;
  } catch (error) {
    await prisma.aIUsageLog.create({
      data: {
        userId: params.userId,
        contestId: params.contestId,
        provider: "gemini",
        model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
        promptVersion: NOTICE_PROMPT_VERSION,
        operation: params.operation,
        status: "error",
        durationMs: Date.now() - started,
        errorMessage: error instanceof Error ? error.message.slice(0, 500) : "Falha na etapa",
      },
    });
    throw error;
  }
}

export function remapAnalysisPages<T>(value: T, chunk: PdfChunk): T {
  return JSON.parse(
    JSON.stringify(value, (key, current) => {
      if (key === "source" && current && typeof current === "object" && "page" in current) {
        return remapSource(current as SourceLike, chunk);
      }
      return current;
    }),
  ) as T;
}
