import { z } from "zod";

const sourceSchema = z.object({
  page: z.number().int().nullable(),
  item: z.string().nullable(),
  annex: z.string().nullable(),
});

const nullableString = z.string().nullable();
const nullableNumber = z.number().nullable();

export const noticeAnalysisSchema = z.object({
  general: z.object({
    name: nullableString,
    agency: nullableString,
    acronym: nullableString,
    noticeNumber: nullableString,
    year: nullableNumber,
    examBoard: nullableString,
    contestType: nullableString,
    geographicScope: nullableString,
    states: z.array(z.string()),
    municipalities: z.array(z.string()),
    officialSite: nullableString,
    registrationLink: nullableString,
    publicationDate: nullableString,
    validityPeriod: nullableString,
    extensionPossibility: nullableString,
    hiringRegime: nullableString,
    executiveSummary: nullableString,
    source: sourceSchema.nullable(),
  }),
  positions: z.array(
    z.object({
      name: z.string(),
      code: nullableString,
      area: nullableString,
      specialty: nullableString,
      education: nullableString,
      requiredTraining: nullableString,
      additionalRequirements: nullableString,
      requiredExperience: nullableString,
      professionalCouncil: nullableString,
      workHours: nullableString,
      initialPay: nullableNumber,
      maximumPay: nullableNumber,
      totalCompensation: nullableNumber,
      bonuses: nullableString,
      benefits: nullableString,
      immediateVacancies: nullableNumber,
      reserveList: nullableNumber,
      broadCompetitionVacancies: nullableNumber,
      reservedVacancies: z.array(
        z.object({
          modality: z.string(),
          quantity: nullableNumber,
          includedInTotal: z.boolean().nullable(),
        }),
      ),
      assignmentLocation: nullableString,
      locations: z.array(z.object({ city: nullableString, state: nullableString })),
      duties: nullableString,
      registrationFee: nullableNumber,
      source: sourceSchema.nullable(),
    }),
  ),
  dates: z.array(
    z.object({
      kind: z.string(),
      title: z.string(),
      date: nullableString,
      localTime: nullableString,
      timezone: nullableString,
      certainty: z.enum(["CONFIRMED", "EXPECTED"]),
      roleName: nullableString,
      location: nullableString,
      stageName: nullableString,
      source: sourceSchema.nullable(),
    }),
  ),
  examStages: z.array(
    z.object({
      name: z.string(),
      examType: nullableString,
      roleName: nullableString,
      questionCount: nullableNumber,
      maximumScore: nullableNumber,
      minimumScore: nullableNumber,
      approvalCriteria: nullableString,
      eliminationCriteria: nullableString,
      wrongAnswerPenalty: nullableString,
      tieBreakCriteria: nullableString,
      durationMinutes: nullableNumber,
      shift: nullableString,
      essayContent: nullableString,
      gradingCriteria: nullableString,
      subjects: z.array(
        z.object({
          name: z.string(),
          questionCount: nullableNumber,
          weight: nullableNumber,
          minimumScore: nullableNumber,
        }),
      ),
      source: sourceSchema.nullable(),
    }),
  ),
  syllabus: z.array(
    z.object({
      roleName: nullableString,
      knowledgeGroup: nullableString,
      subject: z.string(),
      topic: z.string(),
      subtopic: nullableString,
      legislation: nullableString,
      bibliography: nullableString,
      originalWording: z.string(),
      source: sourceSchema.nullable(),
    }),
  ),
  attentionPoints: z.array(
    z.object({
      category: z.string(),
      title: z.string(),
      description: z.string(),
      severity: z.enum(["info", "warning", "critical"]),
      source: sourceSchema.nullable(),
    }),
  ),
  inconsistencies: z.array(
    z.object({
      description: z.string(),
      source: sourceSchema.nullable(),
    }),
  ),
  documentAssessment: z.object({
    isPublicExamNotice: z.boolean(),
    incomplete: z.boolean(),
    missingAnnexes: z.boolean(),
    unreadable: z.boolean(),
    notes: nullableString,
  }),
});

export type NoticeAnalysis = z.infer<typeof noticeAnalysisSchema>;

export const generalStageSchema = z.object({
  general: noticeAnalysisSchema.shape.general,
  attentionPoints: noticeAnalysisSchema.shape.attentionPoints,
  inconsistencies: noticeAnalysisSchema.shape.inconsistencies,
  documentAssessment: noticeAnalysisSchema.shape.documentAssessment,
});

export const positionsStageSchema = z.object({
  positions: noticeAnalysisSchema.shape.positions,
});

export const datesStageSchema = z.object({
  dates: noticeAnalysisSchema.shape.dates,
});

export const examStageSchema = z.object({
  examStages: noticeAnalysisSchema.shape.examStages,
});

export const syllabusStageSchema = z.object({
  syllabus: noticeAnalysisSchema.shape.syllabus,
});

export const trailGenerationSchema = z.object({
  subjects: z.array(
    z.object({
      name: z.string(),
      description: z.string().nullable(),
      knowledgeGroup: z.string().nullable(),
      priority: z.enum(["VERY_HIGH", "HIGH", "MEDIUM", "LOW"]),
      estimatedMinutes: z.number(),
      modules: z.array(
        z.object({
          title: z.string(),
          description: z.string().nullable(),
          topics: z.array(
            z.object({
              title: z.string(),
              description: z.string().nullable(),
              originalNoticeText: z.string().nullable(),
              noticeReference: z.string().nullable(),
              syllabusKey: z.string().nullable(),
              learningObjective: z.string().nullable(),
              whatToStudy: z.string().nullable(),
              fundamentalConcepts: z.array(z.string()),
              prerequisites: z.array(z.string()),
              estimatedMinutes: z.number(),
              difficulty: z.string().nullable(),
              priority: z.enum(["VERY_HIGH", "HIGH", "MEDIUM", "LOW"]),
              isPedagogicalSuggestion: z.boolean(),
            }),
          ),
        }),
      ),
    }),
  ),
});

export type TrailGeneration = z.infer<typeof trailGenerationSchema>;
