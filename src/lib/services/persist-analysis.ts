import type { DateKind, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { NoticeAnalysis } from "@/lib/ai/schemas/notice";
import { defaultTimezone } from "@/lib/env";

const DATE_KINDS: DateKind[] = [
  "NOTICE_PUBLICATION",
  "REGISTRATION_START",
  "REGISTRATION_END",
  "FEE_WAIVER_START",
  "FEE_WAIVER_END",
  "FEE_WAIVER_RESULT",
  "APPEAL_DEADLINE",
  "PAYMENT_DEADLINE",
  "EXAM_LOCATION",
  "OBJECTIVE_EXAM",
  "ESSAY_EXAM",
  "ANSWER_KEY",
  "PRELIMINARY_RESULT",
  "FINAL_RESULT",
  "PHYSICAL_TEST",
  "PSYCHOLOGICAL",
  "TITLE_EXAM",
  "CUSTOM",
  "OTHER",
];

function asDateKind(value: string): DateKind {
  return DATE_KINDS.includes(value as DateKind) ? (value as DateKind) : "OTHER";
}

function parseDateOnly(value: string | null): Date | null {
  if (!value) return null;
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  return new Date(`${match[1]}-${match[2]}-${match[3]}T00:00:00.000Z`);
}

function modality(value: string): "BROAD" | "PCD" | "RACIAL" | "INDIGENOUS" | "OTHER" {
  const normalized = value.toLowerCase();
  if (normalized.includes("pcd") || normalized.includes("defici")) return "PCD";
  if (normalized.includes("racial") || normalized.includes("negro") || normalized.includes("preto")) return "RACIAL";
  if (normalized.includes("indigen")) return "INDIGENOUS";
  if (normalized.includes("ampla")) return "BROAD";
  return "OTHER";
}

export async function persistNoticeAnalysis(params: {
  userId: string;
  contestId: string;
  documentId: string | null;
  analysis: NoticeAnalysis;
  source: string;
  promptVersion: string;
  model: string | null;
}): Promise<void> {
  const { contestId, analysis } = params;
  const pays = analysis.positions
    .map((position) => position.initialPay)
    .filter((value): value is number => typeof value === "number");
  const vacancies = analysis.positions
    .map((position) => position.immediateVacancies)
    .filter((value): value is number => typeof value === "number");

  await prisma.$transaction(async (tx) => {
    await tx.position.deleteMany({ where: { contestId } });
    await tx.importantDate.deleteMany({ where: { contestId } });
    await tx.examStage.deleteMany({ where: { contestId } });
    await tx.syllabusItem.deleteMany({ where: { contestId } });
    await tx.attentionPoint.deleteMany({ where: { contestId } });

    await tx.contest.update({
      where: { id: contestId },
      data: {
        name: analysis.general.name || "Concurso sem nome identificado",
        agency: analysis.general.agency,
        acronym: analysis.general.acronym,
        noticeNumber: analysis.general.noticeNumber,
        year: analysis.general.year,
        examBoard: analysis.general.examBoard,
        contestType: analysis.general.contestType,
        geographicScope: analysis.general.geographicScope,
        states: analysis.general.states,
        municipalities: analysis.general.municipalities,
        officialSite: analysis.general.officialSite,
        registrationLink: analysis.general.registrationLink,
        publicationDate: parseDateOnly(analysis.general.publicationDate),
        validityPeriod: analysis.general.validityPeriod,
        extensionPossibility: analysis.general.extensionPossibility,
        hiringRegime: analysis.general.hiringRegime,
        executiveSummary: analysis.general.executiveSummary,
        totalImmediateVacancies: vacancies.length ? vacancies.reduce((sum, value) => sum + value, 0) : null,
        salaryMin: pays.length ? Math.min(...pays) : null,
        salaryMax: pays.length ? Math.max(...pays) : null,
        educationSummary: [...new Set(analysis.positions.map((item) => item.education).filter(Boolean))].join(", ") || null,
        processingStatus: analysis.documentAssessment.isPublicExamNotice ? "COMPLETED" : "NOT_A_NOTICE",
        analysisSource: params.source,
      },
    });

    const latest = await tx.noticeAnalysis.findFirst({
      where: { contestId },
      orderBy: { version: "desc" },
    });

    await tx.noticeAnalysis.create({
      data: {
        userId: params.userId,
        contestId,
        documentId: params.documentId,
        version: (latest?.version ?? 0) + 1,
        source: params.source,
        promptVersion: params.promptVersion,
        model: params.model,
        rawJson: analysis as unknown as Prisma.InputJsonValue,
        validatedJson: analysis as unknown as Prisma.InputJsonValue,
        inconsistencies: analysis.inconsistencies as unknown as Prisma.InputJsonValue,
      },
    });

    for (const position of analysis.positions) {
      const created = await tx.position.create({
        data: {
          contestId,
          name: position.name,
          code: position.code,
          area: position.area,
          specialty: position.specialty,
          education: position.education,
          requiredTraining: position.requiredTraining,
          additionalRequirements: position.additionalRequirements,
          requiredExperience: position.requiredExperience,
          professionalCouncil: position.professionalCouncil,
          workHours: position.workHours,
          initialPay: position.initialPay,
          maximumPay: position.maximumPay,
          totalCompensation: position.totalCompensation,
          bonuses: position.bonuses,
          benefits: position.benefits,
          immediateVacancies: position.immediateVacancies,
          reserveList: position.reserveList,
          broadCompetitionVacancies: position.broadCompetitionVacancies,
          assignmentLocation: position.assignmentLocation,
          duties: position.duties,
          registrationFee: position.registrationFee,
          sourcePage: position.source?.page ?? null,
          sourceItem: position.source?.item ?? null,
          originalExtracted: position as unknown as Prisma.InputJsonValue,
          locations: {
            create: position.locations.map((location) => ({
              city: location.city,
              state: location.state,
            })),
          },
          vacancies: {
            create: position.reservedVacancies.map((vacancy) => ({
              modality: modality(vacancy.modality),
              quantity: vacancy.quantity,
              includedInTotal: vacancy.includedInTotal ?? true,
            })),
          },
        },
      });

      const relatedSyllabus = analysis.syllabus.filter(
        (item) => !item.roleName || item.roleName === position.name,
      );
      if (relatedSyllabus.length) {
        await tx.syllabusItem.createMany({
          data: relatedSyllabus.map((item) => ({
            contestId,
            positionId: created.id,
            knowledgeGroup: item.knowledgeGroup,
            subject: item.subject,
            topic: item.topic,
            subtopic: item.subtopic,
            legislation: item.legislation,
            bibliography: item.bibliography,
            originalWording: item.originalWording,
            hierarchyPath: [item.knowledgeGroup, item.subject, item.topic, item.subtopic].filter(Boolean).join(" > "),
            sourcePage: item.source?.page ?? null,
            sourceItem: item.source?.item ?? null,
            originalExtracted: item as unknown as Prisma.InputJsonValue,
          })),
        });
      }
    }

    const unscoped = analysis.syllabus.filter((item) => !item.roleName);
    if (unscoped.length && analysis.positions.length === 0) {
      await tx.syllabusItem.createMany({
        data: unscoped.map((item) => ({
          contestId,
          knowledgeGroup: item.knowledgeGroup,
          subject: item.subject,
          topic: item.topic,
          subtopic: item.subtopic,
          legislation: item.legislation,
          bibliography: item.bibliography,
          originalWording: item.originalWording,
          hierarchyPath: [item.knowledgeGroup, item.subject, item.topic, item.subtopic].filter(Boolean).join(" > "),
          sourcePage: item.source?.page ?? null,
          sourceItem: item.source?.item ?? null,
        })),
      });
    }

    for (const date of analysis.dates) {
      const timeInformed = Boolean(date.localTime);
      await tx.importantDate.create({
        data: {
          contestId,
          kind: asDateKind(date.kind),
          title: date.title,
          date: parseDateOnly(date.date),
          localTime: date.localTime,
          timezone: date.timezone || (timeInformed ? defaultTimezone() : null),
          timezoneAssumed: timeInformed && !date.timezone,
          timeInformed,
          certainty: date.certainty,
          location: date.location,
          stageName: date.stageName,
          sourcePage: date.source?.page ?? null,
          sourceItem: date.source?.item ?? null,
          originalExtracted: date as unknown as Prisma.InputJsonValue,
        },
      });
    }

    for (const stage of analysis.examStages) {
      await tx.examStage.create({
        data: {
          contestId,
          name: stage.name,
          examType: stage.examType,
          questionCount: stage.questionCount,
          maximumScore: stage.maximumScore,
          minimumScore: stage.minimumScore,
          approvalCriteria: stage.approvalCriteria,
          eliminationCriteria: stage.eliminationCriteria,
          wrongAnswerPenalty: stage.wrongAnswerPenalty,
          tieBreakCriteria: stage.tieBreakCriteria,
          durationMinutes: stage.durationMinutes,
          shift: stage.shift,
          essayContent: stage.essayContent,
          gradingCriteria: stage.gradingCriteria,
          sourcePage: stage.source?.page ?? null,
          subjects: {
            create: stage.subjects.map((subject) => ({
              name: subject.name,
              questionCount: subject.questionCount,
              weight: subject.weight,
              minimumScore: subject.minimumScore,
            })),
          },
        },
      });
    }

    if (analysis.attentionPoints.length) {
      await tx.attentionPoint.createMany({
        data: analysis.attentionPoints.map((point) => ({
          contestId,
          category: point.category,
          title: point.title,
          description: point.description,
          severity: point.severity,
          sourcePage: point.source?.page ?? null,
          sourceItem: point.source?.item ?? null,
        })),
      });
    }

    await tx.registration.upsert({
      where: { contestId },
      update: {},
      create: {
        userId: params.userId,
        contestId,
        status: "WAITING_OPENING",
        paymentStatus: "NOT_APPLICABLE",
      },
    });
  });
}
