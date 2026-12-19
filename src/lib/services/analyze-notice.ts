import { PDFDocument } from "pdf-lib";
import type { AnalysisJobStage, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { hasGeminiKey, pdfChunkPages } from "@/lib/env";
import { NOTICE_PROMPT_VERSION } from "@/lib/ai/prompts/notice";
import { emptyAnalysis, consolidateAnalyses, mergeDates, mergeExamStages, mergeGeneral, mergePositions, mergeSyllabus } from "@/lib/ai/consolidate";
import { analyzeNotice } from "@/lib/ai/services/extract-general";
import { extractPositions } from "@/lib/ai/services/extract-positions";
import { extractImportantDates } from "@/lib/ai/services/extract-dates";
import { extractExamStructure } from "@/lib/ai/services/extract-exam-structure";
import { extractSyllabus } from "@/lib/ai/services/extract-syllabus";
import { validateNoticeAnalysis } from "@/lib/ai/services/validate-notice-analysis";
import { persistNoticeAnalysis } from "@/lib/services/persist-analysis";
import { readPrivatePdf } from "@/lib/storage";
import { splitPdfPreservingPages, type PdfChunk } from "@/lib/domain/pdf-split";
import type { NoticeAnalysis } from "@/lib/ai/schemas/notice";

const STALE_MS = 15 * 60 * 1000;

function staleBefore(): Date {
  return new Date(Date.now() - STALE_MS);
}

async function heartbeat(jobId: string) {
  await prisma.analysisJob.update({
    where: { id: jobId },
    data: { heartbeatAt: new Date() },
  });
}

async function setStage(jobId: string, stage: AnalysisJobStage, message: string) {
  await prisma.analysisJob.update({
    where: { id: jobId },
    data: { stage, stageMessage: message, status: "RUNNING", heartbeatAt: new Date() },
  });
}

async function assertNotCancelled(jobId: string) {
  const current = await prisma.analysisJob.findUnique({ where: { id: jobId } });
  if (current?.cancelRequested) {
    throw Object.assign(new Error("Processamento cancelado."), { code: "CANCELLED" });
  }
}

async function savePartial(jobId: string, partial: NoticeAnalysis, completedStage?: string) {
  const job = await prisma.analysisJob.findUnique({ where: { id: jobId } });
  const completed = new Set(job?.completedStages ?? []);
  if (completedStage) completed.add(completedStage);
  await prisma.analysisJob.update({
    where: { id: jobId },
    data: {
      partialJson: partial as unknown as Prisma.InputJsonValue,
      completedStages: [...completed],
      heartbeatAt: new Date(),
    },
  });
}

function readPartial(value: Prisma.JsonValue | null): NoticeAnalysis {
  if (!value) return emptyAnalysis();
  try {
    return validateNoticeAnalysis(value);
  } catch {
    return { ...emptyAnalysis(), ...(value as Partial<NoticeAnalysis>) };
  }
}

export async function processAnalysisJob(jobId: string): Promise<void> {
  const claimed = await prisma.analysisJob.updateMany({
    where: {
      id: jobId,
      OR: [
        { status: "QUEUED" },
        { status: "RUNNING", heartbeatAt: { lt: staleBefore() } },
        { status: "RUNNING", heartbeatAt: null },
      ],
    },
    data: { status: "RUNNING", heartbeatAt: new Date() },
  });
  if (claimed.count === 0) return;

  const job = await prisma.analysisJob.findUnique({
    where: { id: jobId },
    include: { contest: { include: { documents: true } } },
  });
  if (!job) return;
  if (job.status === "COMPLETED" || job.status === "CANCELLED") return;
  if (!job.startedAt) {
    await prisma.analysisJob.update({ where: { id: jobId }, data: { startedAt: new Date() } });
  }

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

  await prisma.contest.update({
    where: { id: job.contestId },
    data: { processingStatus: "PROCESSING" },
  });

  try {
    await assertNotCancelled(jobId);
    await setStage(jobId, "PREPARING", "Preparando documento");
    const bytes = await readPrivatePdf(document.storageKey, document.storageDriver);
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

    const chunks: PdfChunk[] = await splitPdfPreservingPages(bytes, pdfChunkPages());
    let partial = readPartial(job.partialJson);
    const done = new Set(job.completedStages);

    if (!hasGeminiKey()) {
      throw Object.assign(
        new Error(
          "Análise real indisponível: GEMINI_API_KEY não está configurada. O documento foi salvo e nenhuma análise simulada foi gerada.",
        ),
        { code: "GEMINI_MISSING" },
      );
    }

    if (!done.has("GENERAL_INFO")) {
      await setStage(jobId, "GENERAL_INFO", "Identificando informações gerais");
      const parts = [];
      for (const chunk of chunks) {
        await assertNotCancelled(jobId);
        await heartbeat(jobId);
        parts.push(await analyzeNotice({ userId: job.userId, contestId: job.contestId, chunk }));
      }
      const merged = consolidateAnalyses(
        parts.map((part) => ({
          ...emptyAnalysis(),
          general: part.general,
          attentionPoints: part.attentionPoints,
          inconsistencies: part.inconsistencies,
          documentAssessment: part.documentAssessment,
        })),
      );
      partial = { ...partial, ...merged, general: mergeGeneral(partial.general, merged.general) };
      await savePartial(jobId, partial, "GENERAL_INFO");
    }

    if (!done.has("POSITIONS")) {
      await setStage(jobId, "POSITIONS", "Identificando cargos e vagas");
      for (const chunk of chunks) {
        await assertNotCancelled(jobId);
        await heartbeat(jobId);
        const part = await extractPositions({ userId: job.userId, contestId: job.contestId, chunk });
        partial = { ...partial, positions: mergePositions(partial.positions, part.positions) };
        await savePartial(jobId, partial);
      }
      await savePartial(jobId, partial, "POSITIONS");
    }

    if (!done.has("DATES")) {
      await setStage(jobId, "DATES", "Identificando datas importantes");
      for (const chunk of chunks) {
        await assertNotCancelled(jobId);
        await heartbeat(jobId);
        const part = await extractImportantDates({ userId: job.userId, contestId: job.contestId, chunk });
        partial = { ...partial, dates: mergeDates(partial.dates, part.dates) };
        await savePartial(jobId, partial);
      }
      await savePartial(jobId, partial, "DATES");
    }

    if (!done.has("EXAM_STRUCTURE")) {
      await setStage(jobId, "EXAM_STRUCTURE", "Identificando estrutura das provas");
      for (const chunk of chunks) {
        await assertNotCancelled(jobId);
        await heartbeat(jobId);
        const part = await extractExamStructure({ userId: job.userId, contestId: job.contestId, chunk });
        partial = { ...partial, examStages: mergeExamStages(partial.examStages, part.examStages) };
        await savePartial(jobId, partial);
      }
      await savePartial(jobId, partial, "EXAM_STRUCTURE");
    }

    if (!done.has("SYLLABUS")) {
      await setStage(jobId, "SYLLABUS", "Extraindo conteúdo programático");
      for (const chunk of chunks) {
        await assertNotCancelled(jobId);
        await heartbeat(jobId);
        const part = await extractSyllabus({ userId: job.userId, contestId: job.contestId, chunk });
        partial = { ...partial, syllabus: mergeSyllabus(partial.syllabus, part.syllabus) };
        await savePartial(jobId, partial);
      }
      await savePartial(jobId, partial, "SYLLABUS");
    }

    await setStage(jobId, "VALIDATING", "Validando informações");
    const analysis = validateNoticeAnalysis(partial);
    await savePartial(jobId, analysis, "VALIDATING");

    if (!analysis.documentAssessment.isPublicExamNotice) {
      await persistNoticeAnalysis({
        userId: job.userId,
        contestId: job.contestId,
        documentId: document.id,
        analysis,
        source: "gemini",
        promptVersion: NOTICE_PROMPT_VERSION,
        model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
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
      model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
    });
    await savePartial(jobId, analysis, "FINALIZING");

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
  }
}

export async function resumePendingJobs(limit = 3): Promise<number> {
  const jobs = await prisma.analysisJob.findMany({
    where: {
      OR: [
        { status: "QUEUED" },
        { status: "RUNNING", heartbeatAt: { lt: staleBefore() } },
        { status: "RUNNING", heartbeatAt: null, startedAt: { lt: staleBefore() } },
      ],
    },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  for (const job of jobs) {
    await processAnalysisJob(job.id);
  }
  return jobs.length;
}

export function kickPendingJobs(limit = 1): void {
  void resumePendingJobs(limit).catch((error) => {
    console.error("Falha ao iniciar o processamento de editais.", error instanceof Error ? error.message : error);
  });
}

async function markCancelled(jobId: string, contestId: string) {
  await prisma.analysisJob.update({
    where: { id: jobId },
    data: {
      status: "CANCELLED",
      cancelRequested: true,
      errorCode: "CANCELLED",
      errorMessage: "Processamento cancelado.",
      finishedAt: new Date(),
    },
  });
  await prisma.contest.update({
    where: { id: contestId },
    data: { processingStatus: "CANCELLED" },
  });
}

export async function requestAnalysisCancel(jobId: string, userId: string): Promise<boolean> {
  const job = await prisma.analysisJob.findFirst({
    where: { id: jobId, userId, status: { in: ["QUEUED", "RUNNING"] } },
  });
  if (!job) return false;

  const heartbeatAge = job.heartbeatAt ? Date.now() - job.heartbeatAt.getTime() : Number.POSITIVE_INFINITY;
  if (job.status === "QUEUED" || heartbeatAge > 10_000) {
    await markCancelled(job.id, job.contestId);
    return true;
  }

  await prisma.analysisJob.update({
    where: { id: job.id },
    data: { cancelRequested: true },
  });
  return true;
}
