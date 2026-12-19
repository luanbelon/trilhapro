"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { applyParticipationDecision, type ParticipationDecision } from "@/lib/domain/participation";
import { generateTrailForContest } from "@/lib/services/trail";
import { processAnalysisJob } from "@/lib/services/analyze-notice";
import type { PaymentStatus, RegistrationStatus } from "@prisma/client";

async function ownedContest(contestId: string) {
  const session = await requireSession();
  const contest = await prisma.contest.findFirst({ where: { id: contestId, userId: session.id } });
  if (!contest) throw new Error("Concurso não encontrado.");
  return { session, contest };
}

export async function decideParticipationAction(contestId: string, decision: ParticipationDecision) {
  const { session, contest } = await ownedContest(contestId);
  const result = applyParticipationDecision(decision);
  await prisma.contest.update({
    where: { id: contest.id },
    data: {
      interestStatus: result.interestStatus,
      archivedAt: result.archived ? new Date() : null,
    },
  });
  await prisma.contestParticipation.upsert({
    where: { contestId },
    update: { interestStatus: result.interestStatus, decidedAt: new Date() },
    create: { userId: session.id, contestId, interestStatus: result.interestStatus },
  });
  if (result.archived) {
    await prisma.notification.deleteMany({ where: { userId: session.id, contestId } });
  }
  revalidatePath("/concursos");
  revalidatePath("/dashboard");
  revalidatePath("/arquivados");
  if (decision === "INTERESTED") redirect(`/concursos/${contestId}/configurar-trilha`);
  if (decision === "NOT_INTERESTED") redirect("/arquivados");
  redirect(`/concursos/${contestId}`);
}

export async function restoreContestAction(contestId: string) {
  const { contest } = await ownedContest(contestId);
  await prisma.contest.update({
    where: { id: contest.id },
    data: { archivedAt: null, interestStatus: "DECIDE_LATER" },
  });
  revalidatePath("/arquivados");
  redirect(`/concursos/${contestId}`);
}

export async function saveTrailConfigAction(contestId: string, formData: FormData) {
  const { session } = await ownedContest(contestId);
  const positionId = String(formData.get("positionId") || "");
  if (!positionId) throw new Error("Selecione um cargo.");
  const position = await prisma.position.findFirst({ where: { id: positionId, contestId } });
  if (!position) throw new Error("Cargo inválido.");

  const weekdays = formData.getAll("weekdays").map((value) => Number(value));
  const knowledgeEntries = [...formData.entries()].filter(([key]) => key.startsWith("knowledge:"));
  const knowledgeBySubject: Record<string, string> = {};
  for (const [key, value] of knowledgeEntries) {
    knowledgeBySubject[key.replace("knowledge:", "")] = String(value);
  }

  await prisma.contestParticipation.update({
    where: { contestId },
    data: {
      positionId,
      selectedArea: String(formData.get("area") || position.area || ""),
      selectedSpecialty: String(formData.get("specialty") || position.specialty || ""),
      selectedLocation: String(formData.get("location") || ""),
      requirementsConfirmed: formData.get("requirementsConfirmed") === "on",
      trailConfirmed: formData.get("trailConfirmed") === "on",
      interestStatus: "INTERESTED",
    },
  });
  await prisma.contest.update({
    where: { id: contestId },
    data: { interestStatus: "INTERESTED", archivedAt: null },
  });
  await prisma.studyAvailability.upsert({
    where: { contestId },
    update: {
      hoursPerDay: Number(formData.get("hoursPerDay") || 3),
      weekdays: weekdays.length ? weekdays : [1, 2, 3, 4, 5],
      preferredSessionMinutes: Number(formData.get("preferredSessionMinutes") || 50),
      studyOnWeekends: formData.get("studyOnWeekends") === "on",
      knowledgeBySubject,
      reserveReviewMinutes: Number(formData.get("reserveReviewMinutes") || 30),
      reserveQuestionMinutes: Number(formData.get("reserveQuestionMinutes") || 40),
    },
    create: {
      userId: session.id,
      contestId,
      hoursPerDay: Number(formData.get("hoursPerDay") || 3),
      weekdays: weekdays.length ? weekdays : [1, 2, 3, 4, 5],
      preferredSessionMinutes: Number(formData.get("preferredSessionMinutes") || 50),
      studyOnWeekends: formData.get("studyOnWeekends") === "on",
      knowledgeBySubject,
      reserveReviewMinutes: Number(formData.get("reserveReviewMinutes") || 30),
      reserveQuestionMinutes: Number(formData.get("reserveQuestionMinutes") || 40),
    },
  });

  const trailId = await generateTrailForContest(session.id, contestId);
  revalidatePath("/trilhas");
  redirect(`/trilhas/${trailId}`);
}

export async function updateRegistrationAction(contestId: string, formData: FormData) {
  const { session } = await ownedContest(contestId);
  await prisma.registration.upsert({
    where: { contestId },
    update: {
      status: String(formData.get("status") || "WAITING_OPENING") as RegistrationStatus,
      paymentStatus: String(formData.get("paymentStatus") || "NOT_APPLICABLE") as PaymentStatus,
      registrationNumber: String(formData.get("registrationNumber") || "") || null,
      candidateAreaUrl: String(formData.get("candidateAreaUrl") || "") || null,
      examLocation: String(formData.get("examLocation") || "") || null,
      address: String(formData.get("address") || "") || null,
      room: String(formData.get("room") || "") || null,
      notes: String(formData.get("notes") || "") || null,
      amountPaid: formData.get("amountPaid") ? Number(formData.get("amountPaid")) : null,
    },
    create: {
      userId: session.id,
      contestId,
      status: String(formData.get("status") || "WAITING_OPENING") as RegistrationStatus,
      paymentStatus: String(formData.get("paymentStatus") || "NOT_APPLICABLE") as PaymentStatus,
    },
  });
  revalidatePath(`/concursos/${contestId}`);
}

export async function correctFieldAction(contestId: string, formData: FormData) {
  const { session } = await ownedContest(contestId);
  const field = String(formData.get("field") || "");
  const value = String(formData.get("value") || "");
  const allowed = ["name", "agency", "examBoard", "registrationLink", "executiveSummary"] as const;
  if (!allowed.includes(field as (typeof allowed)[number])) {
    throw new Error("Campo não permitido para correção.");
  }
  const contest = await prisma.contest.findUniqueOrThrow({ where: { id: contestId } });
  await prisma.manualChange.create({
    data: {
      userId: session.id,
      contestId,
      entity: "CONTEST",
      entityId: contestId,
      field,
      originalValue: contest[field as (typeof allowed)[number]] ?? undefined,
      newValue: value,
    },
  });
  await prisma.contest.update({
    where: { id: contestId },
    data: { [field]: value },
  });
  revalidatePath(`/concursos/${contestId}`);
}

export async function retryAnalysisAction(contestId: string) {
  const { session } = await ownedContest(contestId);
  const job = await prisma.analysisJob.create({
    data: {
      userId: session.id,
      contestId,
      status: "QUEUED",
      stage: "PREPARING",
    },
  });
  await prisma.contest.update({ where: { id: contestId }, data: { processingStatus: "QUEUED" } });
  void processAnalysisJob(job.id);
  redirect(`/concursos/${contestId}`);
}

export async function cancelAnalysisAction(jobId: string) {
  const session = await requireSession();
  await prisma.analysisJob.updateMany({
    where: { id: jobId, userId: session.id, status: { in: ["QUEUED", "RUNNING"] } },
    data: { cancelRequested: true },
  });
}

export async function markNotificationReadAction(id: string) {
  const session = await requireSession();
  await prisma.notification.updateMany({
    where: { id, userId: session.id },
    data: { readAt: new Date() },
  });
  revalidatePath("/dashboard");
}

export async function dismissNotificationAction(id: string) {
  const session = await requireSession();
  const until = new Date();
  until.setHours(23, 59, 59, 999);
  await prisma.notification.updateMany({
    where: { id, userId: session.id },
    data: { dismissedUntil: until },
  });
  revalidatePath("/dashboard");
}
