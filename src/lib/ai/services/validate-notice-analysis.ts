import { noticeAnalysisSchema, type NoticeAnalysis } from "@/lib/ai/schemas/notice";

export function validateNoticeAnalysis(payload: unknown): NoticeAnalysis {
  return noticeAnalysisSchema.parse(payload);
}
