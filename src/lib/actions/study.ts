"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { reviewDueDates, shouldScheduleReview, nextReviewOffset } from "@/lib/domain/reviews";
import { accuracyPercent } from "@/lib/domain/progress";
import { generateStudySchedule } from "@/lib/ai/services/generate-study-schedule";
import type { ReviewRating, TopicStatus } from "@prisma/client";

async function ownedTopic(topicId: string) {
  const session = await requireSession();
  const topic = await prisma.studyTopic.findFirst({
    where: { id: topicId, module: { subject: { trail: { userId: session.id } } } },
    include: { module: { include: { subject: { include: { trail: true } } } } },
  });
  if (!topic) throw new Error("Tópico não encontrado.");
  return { session, topic };
}

export async function startSessionAction(topicId: string) {
  const { session, topic } = await ownedTopic(topicId);
  const running = await prisma.studySession.findFirst({
    where: { userId: session.id, status: { in: ["RUNNING", "PAUSED"] } },
  });
  if (running) return running.id;
  const created = await prisma.studySession.create({
    data: {
      userId: session.id,
      topicId: topic.id,
      status: "RUNNING",
      startedAt: new Date(),
      lastHeartbeatAt: new Date(),
    },
  });
  await prisma.studyTopic.update({ where: { id: topic.id }, data: { status: "IN_PROGRESS" } });
  return created.id;
}

export async function heartbeatSessionAction(sessionId: string, accumulatedSeconds: number) {
  const session = await requireSession();
  await prisma.studySession.updateMany({
    where: { id: sessionId, userId: session.id, status: "RUNNING" },
    data: { accumulatedSeconds, lastHeartbeatAt: new Date() },
  });
}

export async function pauseSessionAction(sessionId: string, accumulatedSeconds: number) {
  const session = await requireSession();
  await prisma.studySession.updateMany({
    where: { id: sessionId, userId: session.id },
    data: { status: "PAUSED", pausedAt: new Date(), accumulatedSeconds },
  });
}

export async function completeTopicAction(topicId: string, formData: FormData) {
  const { session, topic } = await ownedTopic(topicId);
  const solved = Number(formData.get("solved") || 0);
  const correct = Number(formData.get("correct") || 0);
  const wrong = Number(formData.get("wrong") || Math.max(0, solved - correct));
  const minutes = Number(formData.get("minutes") || 0);

  await prisma.studyTopic.update({
    where: { id: topic.id },
    data: {
      status: "COMPLETED",
      theoryDone: true,
      completedAt: new Date(),
      masteryPercent: Math.min(topic.masteryPercent, 60),
    },
  });
  await prisma.studySession.updateMany({
    where: { userId: session.id, topicId, status: { in: ["RUNNING", "PAUSED"] } },
    data: {
      status: "COMPLETED",
      endedAt: new Date(),
      accumulatedSeconds: minutes * 60,
      questionsSolved: solved || null,
      questionsCorrect: correct || null,
      questionsWrong: wrong || null,
      perceivedDifficulty: String(formData.get("difficulty") || "") || null,
    },
  });
  if (solved > 0) {
    await prisma.questionPerformance.create({
      data: {
        userId: session.id,
        topicId,
        subjectName: topic.module.subject.name,
        solved,
        correct,
        wrong,
        accuracy: accuracyPercent(correct, solved),
      },
    });
    await prisma.studyTopic.update({
      where: { id: topic.id },
      data: { questionsDone: true, masteryPercent: Math.round(accuracyPercent(correct, solved)) },
    });
  }

  const exam = await prisma.importantDate.findFirst({
    where: { contestId: topic.module.subject.trail.contestId, kind: "OBJECTIVE_EXAM" },
  });
  const settings = await prisma.userSettings.findUnique({ where: { userId: session.id } });
  const offsets = settings?.reviewOffsetsDays?.length ? settings.reviewOffsetsDays : [1, 7, 30];
  const dues = reviewDueDates(new Date(), offsets);
  for (const [index, due] of dues.entries()) {
    if (!shouldScheduleReview(due, exam?.date ?? null)) continue;
    await prisma.review.create({
      data: { userId: session.id, topicId, dueAt: due, offsetDays: offsets[index] ?? 1 },
    });
  }
  revalidatePath("/estudar");
  revalidatePath("/revisoes");
  revalidatePath("/dashboard");
}

export async function markReinforcementAction(topicId: string) {
  await ownedTopic(topicId);
  await prisma.studyTopic.update({ where: { id: topicId }, data: { status: "NEEDS_REINFORCEMENT" } });
  revalidatePath(`/estudar/${topicId}`);
}

export async function saveTopicNoteAction(topicId: string, formData: FormData) {
  const { session } = await ownedTopic(topicId);
  const body = String(formData.get("body") || "").trim();
  if (!body) return;
  await prisma.personalNote.create({
    data: { userId: session.id, topicId, body, links: String(formData.get("link") || "") ? [String(formData.get("link"))] : [] },
  });
  await prisma.studyTopic.update({
    where: { id: topicId },
    data: { notes: body },
  });
  revalidatePath(`/estudar/${topicId}`);
}

export async function updateVerticalizedAction(topicId: string, field: string, value: boolean | number | string) {
  await ownedTopic(topicId);
  const allowed = [
    "theoryDone",
    "questionsDone",
    "review24hDone",
    "review7dDone",
    "review30dDone",
    "masteryPercent",
    "notes",
    "status",
  ];
  if (!allowed.includes(field)) throw new Error("Campo inválido.");
  await prisma.studyTopic.update({
    where: { id: topicId },
    data: { [field]: field === "status" ? (value as TopicStatus) : value },
  });
}

export async function rateReviewAction(reviewId: string, rating: ReviewRating) {
  const session = await requireSession();
  const review = await prisma.review.findFirst({
    where: { id: reviewId, userId: session.id },
    include: { topic: { include: { module: { include: { subject: { include: { trail: true } } } } } } },
  });
  if (!review) throw new Error("Revisão não encontrada.");
  await prisma.review.update({
    where: { id: reviewId },
    data: { status: "COMPLETED", rating, completedAt: new Date() },
  });
  const nextOffset = nextReviewOffset(rating, review.offsetDays);
  const due = new Date();
  due.setDate(due.getDate() + nextOffset);
  const exam = await prisma.importantDate.findFirst({
    where: { contestId: review.topic.module.subject.trail.contestId, kind: "OBJECTIVE_EXAM" },
  });
  if (shouldScheduleReview(due, exam?.date ?? null) && (rating === "HARD" || rating === "FORGOT" || rating === "REGULAR")) {
    await prisma.review.create({
      data: { userId: session.id, topicId: review.topicId, dueAt: due, offsetDays: nextOffset },
    });
  }
  revalidatePath("/revisoes");
}

export async function rescheduleActivityAction(activityId: string, date: string) {
  const session = await requireSession();
  await prisma.studyActivity.updateMany({
    where: { id: activityId, schedule: { userId: session.id } },
    data: { scheduledDate: new Date(`${date}T00:00:00.000Z`), status: "PENDING" },
  });
  revalidatePath("/dashboard");
  revalidatePath("/calendario");
}

export async function completeActivityAction(activityId: string) {
  const session = await requireSession();
  await prisma.studyActivity.updateMany({
    where: { id: activityId, schedule: { userId: session.id } },
    data: { status: "COMPLETED" },
  });
  revalidatePath("/dashboard");
}

export async function recalculateScheduleAction(trailId: string) {
  const session = await requireSession();
  const trail = await prisma.studyTrail.findFirst({
    where: { id: trailId, userId: session.id },
    include: {
      contest: { include: { availability: true, dates: true } },
      subjects: { include: { modules: { include: { topics: true } } } },
    },
  });
  if (!trail?.contest.availability) throw new Error("Disponibilidade não configurada.");
  const topics = trail.subjects.flatMap((subject) =>
    subject.modules.flatMap((mod) =>
      mod.topics.map((topic) => ({
        id: topic.id,
        subjectId: subject.id,
        subjectName: subject.name,
        title: topic.title,
        estimatedMinutes: topic.estimatedMinutes,
        priorityWeight: 2,
        completed: topic.status === "COMPLETED",
      })),
    ),
  );
  const exam = trail.contest.dates.find((item) => item.kind === "OBJECTIVE_EXAM")?.date ?? null;
  const hours = Number(trail.contest.availability.hoursPerDay.toString());
  const result = generateStudySchedule(
    topics,
    {
      weekdays: trail.contest.availability.weekdays,
      hoursPerDay: hours,
      reserveReviewMinutes: trail.contest.availability.reserveReviewMinutes,
      reserveQuestionMinutes: trail.contest.availability.reserveQuestionMinutes,
    },
    new Date(),
    exam,
  );
  await prisma.studyActivity.deleteMany({
    where: { schedule: { trailId }, status: { not: "COMPLETED" } },
  });
  const schedule =
    (await prisma.studySchedule.findFirst({ where: { trailId } })) ??
    (await prisma.studySchedule.create({
      data: { userId: session.id, contestId: trail.contestId, trailId },
    }));
  if (result.activities.length) {
    await prisma.studyActivity.createMany({
      data: result.activities.map((activity, index) => ({
        scheduleId: schedule.id,
        topicId: activity.topicId || null,
        title: activity.title,
        type: activity.type,
        estimatedMinutes: activity.estimatedMinutes,
        scheduledDate: new Date(`${activity.date}T00:00:00.000Z`),
        sortOrder: index,
      })),
    });
  }
  revalidatePath("/calendario");
  revalidatePath(`/trilhas/${trailId}`);
}
