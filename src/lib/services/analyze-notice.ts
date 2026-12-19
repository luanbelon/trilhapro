import { PDFDocument } from "pdf-lib";
import { prisma } from "@/lib/db";
import { hasGeminiKey } from "@/lib/env";
import { getAiProvider } from "@/lib/ai/gemini";
import { NOTICE_PROMPT_VERSION, NOTICE_SYSTEM_PROMPT } from "@/lib/ai/prompts/notice";
import { parseJsonObject, validateNoticeAnalysis } from "@/lib/ai/validate";
import { withBackoff } from "@/lib/ai/retry";
import { persistNoticeAnalysis } from "@/lib/services/persist-analysis";
import { readPrivatePdf } from "@/lib/storage";
import type { AnalysisJobStage } from "@prisma/client";

const STAGES: AnalysisJobStage[] = [
  "PREPARING",
  "GENERAL_INFO",
  "POSITIONS",
  "DATES",
  "EXAM_STRUCTURE",
  "SYLLABUS",
  "VALIDATING",
  "FINALIZING",
];

async function setStage(jobId: string, stage: AnalysisJobStage, message: string) {
  await prisma.analysisJob.update({
    where: { id: jobId },
    data: { stage, stageMessage: message, status: "RUNNING" },
  });
}

export async function processAnalysisJob(jobId: string): Promise<void> {
  const job = await prisma.analysisJob.findUnique({
    where: { id: jobId },
    include: { contest: { include: { documents: true } } },
  });
  if (!job) return;
  if (job.status === "COMPLETED" || job.status === "CANCELLED") return;

  const document = job.contest.documents[0];
  if (!document) {
    await prisma.analysisJob.update({
      where: { id: jobId },
      data: {
        status: "FAILED",
        errorCode: "MISSING_DOCUMENT",
        errorMessage: "O PDF do edital não foi encontrado.",
        finishedAt: new Date(),
      },
    });
    return;
  }

  await prisma.analysisJob.update({
    where: { id: jobId },
    data: { status: "RUNNING", startedAt: job.startedAt ?? new Date(), stage: "PREPARING" },
  });
  await prisma.contest.update({
    where: { id: job.contestId },
    data: { processingStatus: "PROCESSING" },
  });

  try {
    if (job.cancelRequested) {
      throw Object.assign(new Error("Processamento cancelado."), { code: "CANCELLED" });
    }

    await setStage(jobId, "PREPARING", "Preparando documento");
    const bytes = await readPrivatePdf(document.storageKey);
    let pageCount = document.pageCount;
    try {
      const pdf = await PDFDocument.load(bytes, { ignoreEncryption: true });
      pageCount = pdf.getPageCount();
      await prisma.noticeDocument.update({ where: { id: document.id }, data: { pageCount } });
    } catch {
      throw Object.assign(new Error("Não foi possível ler o PDF. O arquivo pode estar corrompido ou protegido."), {
        code: "UNREADABLE_PDF",
      });
    }

    if (!hasGeminiKey()) {
      throw Object.assign(
        new Error(
          "Análise real indisponível: GEMINI_API_KEY não está configurada. O documento foi salvo e nenhuma análise simulada foi gerada.",
        ),
        { code: "GEMINI_MISSING" },
      );
    }

    const provider = getAiProvider();
    const started = Date.now();
    for (const stage of STAGES.slice(1, 6)) {
      const current = await prisma.analysisJob.findUnique({ where: { id: jobId } });
      if (current?.cancelRequested) {
        throw Object.assign(new Error("Processamento cancelado."), { code: "CANCELLED" });
      }
      await setStage(jobId, stage, stage);
    }

    const userPrompt = `Analise o edital em PDF anexo. O documento tem ${pageCount ?? "número desconhecido de"} páginas. Extraia o JSON completo do schema.`;
    const response = await withBackoff(() =>
      provider.generateJson({
        system: NOTICE_SYSTEM_PROMPT,
        user: userPrompt,
        pdfBytes: bytes,
        pdfMimeType: "application/pdf",
      }),
    );

    await setStage(jobId, "VALIDATING", "Validando informações");
    const parsed = parseJsonObject(response.text);
    const analysis = validateNoticeAnalysis(parsed);

    await prisma.aIUsageLog.create({
      data: {
        userId: job.userId,
        contestId: job.contestId,
        provider: provider.name,
        model: response.model,
        promptVersion: NOTICE_PROMPT_VERSION,
        operation: "analyzeNotice",
        status: "success",
        durationMs: Date.now() - started,
        inputTokens: response.inputTokens,
        outputTokens: response.outputTokens,
        resultJson: analysis,
      },
    });

    if (!analysis.documentAssessment.isPublicExamNotice) {
      await persistNoticeAnalysis({
        userId: job.userId,
        contestId: job.contestId,
        documentId: document.id,
        analysis,
        source: "gemini",
        promptVersion: NOTICE_PROMPT_VERSION,
        model: response.model,
      });
      await prisma.analysisJob.update({
        where: { id: jobId },
        data: {
          status: "FAILED",
          errorCode: "NOT_A_NOTICE",
          errorMessage: "O documento não foi identificado como edital de concurso público.",
          finishedAt: new Date(),
        },
      });
      return;
    }

    await setStage(jobId, "FINALIZING", "Finalizando análise");
    await persistNoticeAnalysis({
      userId: job.userId,
      contestId: job.contestId,
      documentId: document.id,
      analysis,
      source: "gemini",
      promptVersion: NOTICE_PROMPT_VERSION,
      model: response.model,
    });

    await prisma.analysisJob.update({
      where: { id: jobId },
      data: { status: "COMPLETED", stage: "DONE", stageMessage: "Análise concluída", finishedAt: new Date() },
    });
  } catch (error) {
    const code = typeof error === "object" && error && "code" in error ? String(error.code) : "ANALYSIS_FAILED";
    const message = error instanceof Error ? error.message : "Falha ao analisar o edital.";
    const cancelled = code === "CANCELLED";
    await prisma.analysisJob.update({
      where: { id: jobId },
      data: {
        status: cancelled ? "CANCELLED" : "FAILED",
        errorCode: code,
        errorMessage: message,
        finishedAt: new Date(),
        retryCount: { increment: cancelled ? 0 : 1 },
      },
    });
    await prisma.contest.update({
      where: { id: job.contestId },
      data: { processingStatus: cancelled ? "CANCELLED" : "FAILED" },
    });
    await prisma.aIUsageLog.create({
      data: {
        userId: job.userId,
        contestId: job.contestId,
        provider: "gemini",
        model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
        promptVersion: NOTICE_PROMPT_VERSION,
        operation: "analyzeNotice",
        status: "error",
        errorMessage: message.slice(0, 500),
      },
    });
  }
}
