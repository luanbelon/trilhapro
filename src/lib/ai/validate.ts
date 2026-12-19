import { noticeAnalysisSchema, trailGenerationSchema, type NoticeAnalysis, type TrailGeneration } from "@/lib/ai/schemas/notice";
import { validateNoticeAnalysis as validateNotice } from "@/lib/ai/services/validate-notice-analysis";

export function parseJsonObject(text: string): unknown {
  const trimmed = text.trim();
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start < 0 || end < 0) {
    throw new Error("A resposta da IA não contém um JSON válido.");
  }
  return JSON.parse(trimmed.slice(start, end + 1)) as unknown;
}

export function validateNoticeAnalysis(payload: unknown): NoticeAnalysis {
  return validateNotice(payload);
}

export function validateTrailGeneration(payload: unknown): TrailGeneration {
  return trailGenerationSchema.parse(payload);
}

export { noticeAnalysisSchema };
