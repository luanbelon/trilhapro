"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { applyParticipationDecision, type ParticipationDecision } from "@/lib/domain/participation";
import { generateTrailForContest } from "@/lib/services/trail";
import { kickPendingJobs, requestAnalysisCancel } from "@/lib/services/analyze-notice";
import type { ManualChangeEntity, PaymentStatus, RegistrationStatus } from "@prisma/client";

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

function optionalDate(value: FormDataEntryValue | null): Date | null {
  const text = String(value || "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  return new Date(`${text}T00:00:00.000Z`);
}

function registrationPayload(formData: FormData) {
  return {
    status: String(formData.get("status") || "WAITING_OPENING") as RegistrationStatus,
    paymentStatus: String(formData.get("paymentStatus") || "NOT_APPLICABLE") as PaymentStatus,
    registrationNumber: String(formData.get("registrationNumber") || "") || null,
    registrationDate: optionalDate(formData.get("registrationDate")),
    amountPaid: formData.get("amountPaid") ? Number(formData.get("amountPaid")) : null,
    paymentDate: optionalDate(formData.get("paymentDate")),
    candidateAreaUrl: String(formData.get("candidateAreaUrl") || "") || null,
    examLocation: String(formData.get("examLocation") || "") || null,
    address: String(formData.get("address") || "") || null,
    room: String(formData.get("room") || "") || null,
    notes: String(formData.get("notes") || "") || null,
  };
}

export async function updateRegistrationAction(contestId: string, formData: FormData) {
  const { session } = await ownedContest(contestId);
  const data = registrationPayload(formData);
  await prisma.registration.upsert({
    where: { contestId },
    update: data,
    create: {
      userId: session.id,
      contestId,
      ...data,
    },
  });
  revalidatePath(`/concursos/${contestId}`);
}

const CONTEST_FIELDS = ["name", "agency", "examBoard", "registrationLink", "executiveSummary", "officialSite"] as const;
const POSITION_FIELDS = [
  "name",
  "education",
  "area",
  "specialty",
  "initialPay",
  "maximumPay",
  "immediateVacancies",
  "reserveList",
  "requiredTraining",
  "additionalRequirements",
  "benefits",
] as const;
const DATE_FIELDS = ["title", "date", "localTime", "certainty"] as const;
const EXAM_FIELDS = ["name", "examType", "questionCount", "durationMinutes", "approvalCriteria", "eliminationCriteria"] as const;
const SYLLABUS_FIELDS = ["subject", "topic", "subtopic", "originalWording", "legislation"] as const;

function parseCorrectedValue(field: string, value: string): string | number | Date | null {
  if (["initialPay", "maximumPay", "immediateVacancies", "reserveList", "questionCount", "durationMinutes"].includes(field)) {
    if (!value.trim()) return null;
    const numeric = Number(value.replace(",", "."));
    if (!Number.isFinite(numeric)) throw new Error("Informe um número válido.");
    return numeric;
  }
  if (field === "date") {
    if (!value.trim()) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Use a data no formato AAAA-MM-DD.");
    return new Date(`${value}T00:00:00.000Z`);
  }
  return value;
}

export async function correctFieldAction(contestId: string, formData: FormData) {
  const { session } = await ownedContest(contestId);
  const entity = String(formData.get("entity") || "CONTEST") as ManualChangeEntity;
  const entityId = String(formData.get("entityId") || contestId);
  const field = String(formData.get("field") || "");
  const rawValue = String(formData.get("value") || "");
  const newValue = parseCorrectedValue(field, rawValue);

  if (entity === "CONTEST") {
    if (!CONTEST_FIELDS.includes(field as (typeof CONTEST_FIELDS)[number])) throw new Error("Campo não permitido para correção.");
    const contest = await prisma.contest.findUniqueOrThrow({ where: { id: contestId } });
    const original = contest[field as (typeof CONTEST_FIELDS)[number]];
    await prisma.manualChange.create({
      data: {
        userId: session.id,
        contestId,
        entity,
        entityId: contestId,
        field,
        originalValue: original ?? undefined,
        newValue: rawValue,
      },
    });
    await prisma.contest.update({ where: { id: contestId }, data: { [field]: rawValue } });
  } else if (entity === "POSITION") {
    if (!POSITION_FIELDS.includes(field as (typeof POSITION_FIELDS)[number])) throw new Error("Campo não permitido para correção.");
    const position = await prisma.position.findFirst({ where: { id: entityId, contestId } });
    if (!position) throw new Error("Cargo não encontrado.");
    const original = position[field as (typeof POSITION_FIELDS)[number]];
    await prisma.manualChange.create({
      data: {
        userId: session.id,
        contestId,
        entity,
        entityId,
        field,
        originalValue: original === null || original === undefined ? undefined : JSON.parse(JSON.stringify(original)),
        newValue: rawValue,
      },
    });
    await prisma.position.update({ where: { id: entityId }, data: { [field]: newValue } });
  } else if (entity === "IMPORTANT_DATE") {
    if (!DATE_FIELDS.includes(field as (typeof DATE_FIELDS)[number])) throw new Error("Campo não permitido para correção.");
    const date = await prisma.importantDate.findFirst({ where: { id: entityId, contestId } });
    if (!date) throw new Error("Data não encontrada.");
    const original = date[field as (typeof DATE_FIELDS)[number]];
    await prisma.manualChange.create({
      data: {
        userId: session.id,
        contestId,
        entity,
        entityId,
        field,
        originalValue: original === null || original === undefined ? undefined : JSON.parse(JSON.stringify(original)),
        newValue: rawValue,
      },
    });
    await prisma.importantDate.update({
      where: { id: entityId },
      data: {
        [field]: newValue,
        ...(field === "localTime" ? { timeInformed: Boolean(rawValue) } : {}),
      },
    });
  } else if (entity === "EXAM_STAGE") {
    if (!EXAM_FIELDS.includes(field as (typeof EXAM_FIELDS)[number])) throw new Error("Campo não permitido para correção.");
    const stage = await prisma.examStage.findFirst({ where: { id: entityId, contestId } });
    if (!stage) throw new Error("Etapa não encontrada.");
    const original = stage[field as (typeof EXAM_FIELDS)[number]];
    await prisma.manualChange.create({
      data: {
        userId: session.id,
        contestId,
        entity,
        entityId,
        field,
        originalValue: original === null || original === undefined ? undefined : JSON.parse(JSON.stringify(original)),
        newValue: rawValue,
      },
    });
    await prisma.examStage.update({ where: { id: entityId }, data: { [field]: newValue } });
  } else if (entity === "SYLLABUS_ITEM") {
    if (!SYLLABUS_FIELDS.includes(field as (typeof SYLLABUS_FIELDS)[number])) throw new Error("Campo não permitido para correção.");
    const item = await prisma.syllabusItem.findFirst({ where: { id: entityId, contestId } });
    if (!item) throw new Error("Item do conteúdo programático não encontrado.");
    const original = item[field as (typeof SYLLABUS_FIELDS)[number]];
    await prisma.manualChange.create({
      data: {
        userId: session.id,
        contestId,
        entity,
        entityId,
        field,
        originalValue: original ?? undefined,
        newValue: rawValue,
      },
    });
    await prisma.syllabusItem.update({ where: { id: entityId }, data: { [field]: rawValue || null } });
  } else {
    throw new Error("Tipo de correção não suportado.");
  }

  revalidatePath(`/concursos/${contestId}`);
}

export async function retryAnalysisAction(contestId: string) {
  const { session } = await ownedContest(contestId);
  const document = await prisma.noticeDocument.findFirst({ where: { contestId, userId: session.id } });
  await prisma.analysisJob.create({
    data: {
      userId: session.id,
      contestId,
      documentId: document?.id,
      status: "QUEUED",
      stage: "PREPARING",
    },
  });
  await prisma.contest.update({ where: { id: contestId }, data: { processingStatus: "QUEUED" } });
  kickPendingJobs(1);
  redirect(`/concursos/${contestId}`);
}

export async function cancelAnalysisAction(jobId: string) {
  const session = await requireSession();
  await requestAnalysisCancel(jobId, session.id);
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
