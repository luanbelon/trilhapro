import { NextResponse } from "next/server";
import { PDFDocument } from "pdf-lib";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { noticeMaxBytes } from "@/lib/env";
import { isPdfMagic, looksEncryptedPdf } from "@/lib/domain/pdf";
import { savePrivatePdf, sha256 } from "@/lib/storage";
import { processAnalysisJob } from "@/lib/services/analyze-notice";

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const form = await request.formData();
  const file = form.get("file");
  const reuse = form.get("reuse") === "true";
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Envie um arquivo PDF." }, { status: 400 });
  }
  if (file.size > noticeMaxBytes()) {
    return NextResponse.json({ error: "O arquivo ultrapassa o limite configurado." }, { status: 400 });
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  if (!isPdfMagic(bytes)) {
    return NextResponse.json({ error: "O arquivo não é um PDF válido." }, { status: 400 });
  }
  if (looksEncryptedPdf(bytes)) {
    return NextResponse.json({ error: "O PDF está protegido por senha e não pode ser analisado." }, { status: 400 });
  }

  try {
    await PDFDocument.load(bytes);
  } catch {
    return NextResponse.json({ error: "Não foi possível ler o PDF." }, { status: 400 });
  }

  const hash = sha256(bytes);
  const duplicate = await prisma.noticeDocument.findUnique({
    where: { userId_sha256: { userId: session.id, sha256: hash } },
    include: { contest: true },
  });
  if (duplicate && !reuse) {
    return NextResponse.json({
      duplicate: true,
      contestId: duplicate.contestId,
      contestName: duplicate.contest.name,
      message: "Este edital já foi enviado. Você pode reutilizar a análise existente.",
    });
  }
  if (duplicate && reuse) {
    return NextResponse.json({ contestId: duplicate.contestId, reused: true });
  }

  const stored = await savePrivatePdf(session.id, bytes, file.name);
  const contest = await prisma.contest.create({
    data: {
      userId: session.id,
      name: file.name.replace(/\.pdf$/i, ""),
      processingStatus: "QUEUED",
      analysisSource: "pending",
    },
  });
  const document = await prisma.noticeDocument.create({
    data: {
      userId: session.id,
      contestId: contest.id,
      originalName: file.name,
      mimeType: "application/pdf",
      byteSize: file.size,
      sha256: hash,
      storageKey: stored.key,
      storageDriver: stored.driver,
    },
  });
  const job = await prisma.analysisJob.create({
    data: {
      userId: session.id,
      contestId: contest.id,
      documentId: document.id,
      status: "QUEUED",
      stage: "UPLOADING",
      stageMessage: "Enviando documento",
    },
  });

  void processAnalysisJob(job.id);
  return NextResponse.json({ contestId: contest.id, jobId: job.id });
}
