import { prisma } from "@/lib/db";
import { hasGeminiKey } from "@/lib/env";
import { getAiProvider } from "@/lib/ai/gemini";
import { TRAIL_PROMPT_VERSION, TRAIL_SYSTEM_PROMPT } from "@/lib/ai/prompts/notice";
import { parseJsonObject, validateTrailGeneration } from "@/lib/ai/validate";
import { syllabusCoveragePercent } from "@/lib/domain/progress";
import { canGenerateTrail } from "@/lib/domain/participation";
import { distributeSchedule, planViability } from "@/lib/domain/schedule";
import type { KnowledgeLevel, PriorityLevel } from "@prisma/client";

const COLORS = ["#4F46E5", "#0EA5E9", "#16A34A", "#F59E0B", "#DC2626", "#7C3AED", "#0F766E"];

function knowledgeMinutes(level: KnowledgeLevel, base: number): number {
  if (level === "NEVER_STUDIED") return Math.round(base * 1.4);
  if (level === "BASIC") return base;
  if (level === "INTERMEDIATE") return Math.round(base * 0.8);
  if (level === "ADVANCED") return Math.round(base * 0.55);
  return Math.round(base * 0.35);
}

export async function generateTrailForContest(userId: string, contestId: string): Promise<string> {
  const contest = await prisma.contest.findFirst({
    where: { id: contestId, userId },
    include: {
      participation: true,
      availability: true,
      syllabusItems: true,
      examStages: { include: { subjects: true } },
      positions: true,
    },
  });
  if (!contest || !contest.participation || !contest.availability || !contest.participation.positionId) {
    throw new Error("Configure a participação e a disponibilidade antes de gerar a trilha.");
  }
  if (
    !canGenerateTrail({
      interestStatus: contest.participation.interestStatus,
      positionId: contest.participation.positionId,
      requirementsConfirmed: contest.participation.requirementsConfirmed,
      trailConfirmed: contest.participation.trailConfirmed,
    })
  ) {
    throw new Error("A trilha só pode ser gerada depois da confirmação de participação, cargo e requisitos.");
  }

  const positionId = contest.participation.positionId;
  const items = contest.syllabusItems.filter((item) => !item.positionId || item.positionId === positionId);
  if (items.length === 0) {
    throw new Error("Não há conteúdo programático aplicável a este cargo.");
  }

  const knowledge = (contest.availability.knowledgeBySubject ?? {}) as Record<string, KnowledgeLevel>;
  let generationSource = "local-deterministic";
  const subjectsMap = new Map<
    string,
    {
      name: string;
      group: string | null;
      topics: typeof items;
    }
  >();

  for (const item of items) {
    const key = item.subject;
    const current = subjectsMap.get(key) ?? { name: item.subject, group: item.knowledgeGroup, topics: [] };
    current.topics.push(item);
    subjectsMap.set(key, current);
  }

  if (hasGeminiKey()) {
    try {
      const provider = getAiProvider();
      const started = Date.now();
      const response = await provider.generateJson({
        system: TRAIL_SYSTEM_PROMPT,
        user: JSON.stringify({
          position: contest.positions.find((item) => item.id === positionId),
          syllabus: items,
          exam: contest.examStages,
          availability: contest.availability,
        }),
      });
      const trail = validateTrailGeneration(parseJsonObject(response.text));
      await prisma.aIUsageLog.create({
        data: {
          userId,
          contestId,
          provider: "gemini",
          model: response.model,
          promptVersion: TRAIL_PROMPT_VERSION,
          operation: "generateStudyTrail",
          status: "success",
          durationMs: Date.now() - started,
          inputTokens: response.inputTokens,
          outputTokens: response.outputTokens,
        },
      });
      generationSource = "gemini";
      return persistGeneratedTrail(userId, contestId, positionId, generationSource, trail.subjects, items, contest.availability);
    } catch (error) {
      await prisma.aIUsageLog.create({
        data: {
          userId,
          contestId,
          provider: "gemini",
          model: process.env.GEMINI_MODEL || "gemini-2.5-flash",
          promptVersion: TRAIL_PROMPT_VERSION,
          operation: "generateStudyTrail",
          status: "error",
          errorMessage: error instanceof Error ? error.message.slice(0, 500) : "Falha ao gerar trilha",
        },
      });
    }
  }

  const localSubjects = [...subjectsMap.values()].map((subject) => ({
    name: subject.name,
    description: `Conteúdo oficial de ${subject.name}.`,
    knowledgeGroup: subject.group,
    priority: "HIGH" as PriorityLevel,
    estimatedMinutes: subject.topics.length * 50,
    modules: [
      {
        title: "Conteúdo do edital",
        description: "Itens extraídos do conteúdo programático oficial.",
        topics: subject.topics.map((item) => ({
          title: item.subtopic || item.topic,
          description: item.originalWording,
          originalNoticeText: item.originalWording,
          noticeReference: item.sourceItem || (item.sourcePage ? `Página ${item.sourcePage}` : null),
          syllabusKey: item.id,
          learningObjective: `Estudar o item oficial: ${item.topic}`,
          whatToStudy: item.originalWording,
          fundamentalConcepts: [item.topic],
          prerequisites: [] as string[],
          estimatedMinutes: knowledgeMinutes(knowledge[subject.name] ?? "BASIC", 50),
          difficulty: "média",
          priority: "HIGH" as PriorityLevel,
          isPedagogicalSuggestion: false,
        })),
      },
    ],
  }));

  return persistGeneratedTrail(
    userId,
    contestId,
    positionId,
    generationSource,
    localSubjects,
    items,
    contest.availability,
  );
}

async function persistGeneratedTrail(
  userId: string,
  contestId: string,
  positionId: string,
  generationSource: string,
  subjects: Array<{
    name: string;
    description: string | null;
    knowledgeGroup: string | null;
    priority: PriorityLevel;
    estimatedMinutes: number;
    modules: Array<{
      title: string;
      description: string | null;
      topics: Array<{
        title: string;
        description: string | null;
        originalNoticeText: string | null;
        noticeReference: string | null;
        syllabusKey: string | null;
        learningObjective: string | null;
        whatToStudy: string | null;
        fundamentalConcepts: string[];
        prerequisites: string[];
        estimatedMinutes: number;
        difficulty: string | null;
        priority: PriorityLevel;
        isPedagogicalSuggestion: boolean;
      }>;
    }>;
  }>,
  officialItems: Array<{ id: string; subject: string; topic: string }>,
  availability: {
    weekdays: number[];
    hoursPerDay: { toString(): string } | number;
    reserveReviewMinutes: number;
    reserveQuestionMinutes: number;
  },
): Promise<string> {
  const existing = await prisma.studyTrail.findUnique({
    where: { contestId_positionId: { contestId, positionId } },
  });
  if (existing) {
    await prisma.studyTrail.delete({ where: { id: existing.id } });
  }

  const covered: string[] = [];
  const officialIds = officialItems.map((item) => item.id);

  const trail = await prisma.studyTrail.create({
    data: {
      userId,
      contestId,
      positionId,
      generationSource,
      coveragePercent: 0,
    },
  });

  let subjectIndex = 0;
  for (const subject of subjects) {
    const createdSubject = await prisma.studySubject.create({
      data: {
        trailId: trail.id,
        name: subject.name,
        description: subject.description,
        knowledgeGroup: subject.knowledgeGroup,
        priority: subject.priority,
        estimatedMinutes: subject.estimatedMinutes,
        color: COLORS[subjectIndex % COLORS.length],
        sortOrder: subjectIndex,
      },
    });
    subjectIndex += 1;
    let moduleIndex = 0;
    for (const trailModule of subject.modules) {
      const createdModule = await prisma.studyModule.create({
        data: {
          subjectId: createdSubject.id,
          title: trailModule.title,
          description: trailModule.description,
          sortOrder: moduleIndex,
        },
      });
      moduleIndex += 1;
      let topicIndex = 0;
      for (const topic of trailModule.topics) {
        const matched =
          officialItems.find((item) => item.id === topic.syllabusKey) ||
          officialItems.find(
            (item) => item.subject === subject.name && (item.topic === topic.title || topic.originalNoticeText?.includes(item.topic)),
          );
        if (matched) covered.push(matched.id);
        await prisma.studyTopic.create({
          data: {
            moduleId: createdModule.id,
            syllabusItemId: matched?.id,
            title: topic.title,
            description: topic.description,
            originalNoticeText: topic.originalNoticeText,
            noticeReference: topic.noticeReference,
            learningObjective: topic.learningObjective,
            whatToStudy: topic.whatToStudy,
            fundamentalConcepts: topic.fundamentalConcepts.join("; "),
            prerequisites: topic.prerequisites.join("; "),
            estimatedMinutes: Math.max(15, Math.round(topic.estimatedMinutes)),
            difficulty: topic.difficulty,
            priority: topic.priority,
            suggestedOrder: topicIndex,
            isPedagogicalSuggestion: topic.isPedagogicalSuggestion,
          },
        });
        topicIndex += 1;
      }
    }
  }

  for (const item of officialItems) {
    if (covered.includes(item.id)) continue;
    const subject = await prisma.studySubject.findFirst({ where: { trailId: trail.id, name: item.subject } });
    const targetSubject =
      subject ??
      (await prisma.studySubject.create({
        data: {
          trailId: trail.id,
          name: item.subject,
          color: COLORS[0],
          priority: "HIGH",
        },
      }));
    const trailModule =
      (await prisma.studyModule.findFirst({ where: { subjectId: targetSubject.id } })) ??
      (await prisma.studyModule.create({
        data: { subjectId: targetSubject.id, title: "Itens oficiais pendentes de organização" },
      }));
    await prisma.studyTopic.create({
      data: {
        moduleId: trailModule.id,
        syllabusItemId: item.id,
        title: item.topic,
        originalNoticeText: item.topic,
        isPedagogicalSuggestion: false,
        estimatedMinutes: 45,
      },
    });
    covered.push(item.id);
  }

  const coverage = syllabusCoveragePercent(officialIds, covered);
  const topics = await prisma.studyTopic.findMany({
    where: { module: { subject: { trailId: trail.id } } },
    include: { module: { include: { subject: true } } },
  });
  const needed = topics.reduce((sum, topic) => sum + topic.estimatedMinutes, 0);
  const hours = typeof availability.hoursPerDay === "number" ? availability.hoursPerDay : Number(availability.hoursPerDay.toString());
  const exam = await prisma.importantDate.findFirst({
    where: { contestId, kind: "OBJECTIVE_EXAM" },
  });
  const schedule = distributeSchedule(
    topics.map((topic) => ({
      id: topic.id,
      subjectId: topic.module.subjectId,
      subjectName: topic.module.subject.name,
      title: topic.title,
      estimatedMinutes: topic.estimatedMinutes,
      priorityWeight: topic.priority === "VERY_HIGH" ? 4 : topic.priority === "HIGH" ? 3 : topic.priority === "MEDIUM" ? 2 : 1,
      completed: topic.status === "COMPLETED",
    })),
    {
      weekdays: availability.weekdays,
      hoursPerDay: hours,
      reserveReviewMinutes: availability.reserveReviewMinutes,
      reserveQuestionMinutes: availability.reserveQuestionMinutes,
    },
    new Date(),
    exam?.date ?? null,
  );

  await prisma.studyTrail.update({
    where: { id: trail.id },
    data: {
      coveragePercent: coverage,
      estimatedHours: needed / 60,
      viabilityPercent: planViability(needed, schedule.availableMinutes),
      infeasibleContent: schedule.leftover.map((item) => item.title),
    },
  });

  const createdSchedule = await prisma.studySchedule.create({
    data: { userId, contestId, trailId: trail.id, cycleWeeks: exam?.date ? null : 4 },
  });
  if (schedule.activities.length) {
    await prisma.studyActivity.createMany({
      data: schedule.activities.map((activity, index) => ({
        scheduleId: createdSchedule.id,
        topicId: activity.topicId || null,
        title: activity.title,
        type: activity.type,
        estimatedMinutes: activity.estimatedMinutes,
        scheduledDate: new Date(`${activity.date}T00:00:00.000Z`),
        sortOrder: index,
      })),
    });
  }

  return trail.id;
}
