import { describe, expect, it } from "vitest";
import { daysUntil } from "../src/lib/domain/dates";
import { generateContestAlerts } from "../src/lib/domain/alerts";
import { applyParticipationDecision, canGenerateTrail } from "../src/lib/domain/participation";
import { syllabusCoveragePercent, topicCompletionPercent, accuracyPercent } from "../src/lib/domain/progress";
import { distributeSchedule, planViability } from "../src/lib/domain/schedule";
import { nextReviewOffset, reviewDueDates, shouldScheduleReview } from "../src/lib/domain/reviews";
import { validateNoticeAnalysis } from "../src/lib/ai/validate";
import { isPdfMagic } from "../src/lib/domain/pdf";
import { remapSourcePage } from "../src/lib/domain/pdf-split";
import { consolidateAnalyses, emptyAnalysis } from "../src/lib/ai/consolidate";
import { storageDriver } from "../src/lib/env";

const today = new Date("2026-12-19T12:00:00.000Z");

describe("prazos", () => {
  it("calcula dias restantes em calendário", () => {
    expect(daysUntil(new Date("2026-12-21T00:00:00.000Z"), today)).toBe(2);
  });
});

describe("alertas", () => {
  const base = {
    contestId: "c1",
    contestName: "Concurso",
    interestStatus: "INTERESTED" as const,
    archived: false,
    registrationStatus: "OPEN" as const,
    paymentStatus: "PENDING" as const,
    registrationStart: new Date("2026-12-20T00:00:00.000Z"),
    registrationEnd: new Date("2026-12-21T00:00:00.000Z"),
    paymentDeadline: new Date("2026-12-22T00:00:00.000Z"),
    examDate: new Date("2027-01-18T00:00:00.000Z"),
    registrationLink: null,
    pendingReviews: 3,
  };

  it("gera alerta mesmo quando o dia exato anterior foi perdido", () => {
    const alerts = generateContestAlerts(base, today);
    expect(alerts.some((item) => item.kind === "REGISTRATION_CLOSING")).toBe(true);
  });

  it("não alerta encerramento se a inscrição já foi confirmada", () => {
    const alerts = generateContestAlerts({ ...base, registrationStatus: "CONFIRMED" }, today);
    expect(alerts.some((item) => item.kind === "REGISTRATION_CLOSING")).toBe(false);
  });

  it("não alerta pagamento quando já está pago", () => {
    const alerts = generateContestAlerts({ ...base, registrationStatus: "SUBMITTED", paymentStatus: "PAID" }, today);
    expect(alerts.some((item) => item.kind === "PAYMENT_DEADLINE")).toBe(false);
  });

  it("não gera alertas para concurso arquivado", () => {
    expect(generateContestAlerts({ ...base, archived: true }, today)).toEqual([]);
  });
});

describe("participação", () => {
  it("arquiva quando não há interesse", () => {
    expect(applyParticipationDecision("NOT_INTERESTED").archived).toBe(true);
  });

  it("só libera trilha após cargo, requisitos e confirmação", () => {
    expect(
      canGenerateTrail({
        interestStatus: "INTERESTED",
        positionId: "p1",
        requirementsConfirmed: true,
        trailConfirmed: true,
      }),
    ).toBe(true);
    expect(
      canGenerateTrail({
        interestStatus: "DECIDE_LATER",
        positionId: "p1",
        requirementsConfirmed: true,
        trailConfirmed: true,
      }),
    ).toBe(false);
  });
});

describe("progresso e cobertura", () => {
  it("calcula cobertura do edital", () => {
    expect(syllabusCoveragePercent(["a", "b", "c"], ["a", "c"])).toBe(66.67);
  });

  it("não trata conclusão como domínio", () => {
    expect(topicCompletionPercent([{ status: "COMPLETED", masteryPercent: 40 }])).toBe(100);
    expect(accuracyPercent(8, 10)).toBe(80);
  });
});

describe("cronograma e revisões", () => {
  it("não agenda mais horas do que o disponível e deixa sobra quando inviável", () => {
    const result = distributeSchedule(
      [
        {
          id: "t1",
          subjectId: "s1",
          subjectName: "Português",
          title: "Crase",
          estimatedMinutes: 400,
          priorityWeight: 3,
          completed: false,
        },
      ],
      { weekdays: [1], hoursPerDay: 1, reserveReviewMinutes: 0, reserveQuestionMinutes: 0 },
      new Date("2026-12-21T00:00:00.000Z"),
      new Date("2026-12-21T00:00:00.000Z"),
    );
    expect(result.availableMinutes).toBe(60);
    expect(result.leftover.length).toBe(1);
    expect(planViability(400, 60)).toBe(15);
  });

  it("cria revisões em 1, 7 e 30 dias e antecipa quando o desempenho é ruim", () => {
    const dues = reviewDueDates(new Date("2026-12-19T00:00:00.000Z"));
    expect(dues).toHaveLength(3);
    expect(nextReviewOffset("FORGOT", 7)).toBe(3);
    expect(shouldScheduleReview(new Date("2027-02-01"), new Date("2027-01-18"))).toBe(false);
  });
});

describe("validação de IA e PDF", () => {
  it("rejeita JSON de análise incompleto", () => {
    expect(() => validateNoticeAnalysis({ general: {} })).toThrow();
  });

  it("reconhece assinatura real de PDF", () => {
    expect(isPdfMagic(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe(true);
    expect(isPdfMagic(new Uint8Array([0x00, 0x01]))).toBe(false);
  });

  it("preserva o número da página original ao consolidar trechos", () => {
    expect(remapSourcePage(2, 9, 16)).toBe(10);
    expect(remapSourcePage(10, 9, 16)).toBe(10);
  });

  it("consolida análises parciais sem duplicar cargos nem conteúdo", () => {
    const first = emptyAnalysis();
    first.positions = [
      {
        name: "Analista",
        code: "A1",
        area: null,
        specialty: null,
        education: "Superior",
        requiredTraining: null,
        additionalRequirements: null,
        requiredExperience: null,
        professionalCouncil: null,
        workHours: null,
        initialPay: 5000,
        maximumPay: null,
        totalCompensation: null,
        bonuses: null,
        benefits: null,
        immediateVacancies: 2,
        reserveList: 4,
        broadCompetitionVacancies: 2,
        reservedVacancies: [],
        assignmentLocation: null,
        locations: [],
        duties: null,
        registrationFee: null,
        source: { page: 3, item: null, annex: null },
      },
    ];
    first.syllabus = [
      {
        roleName: "Analista",
        knowledgeGroup: null,
        subject: "Português",
        topic: "Crase",
        subtopic: null,
        legislation: null,
        bibliography: null,
        originalWording: "Crase.",
        source: { page: 10, item: null, annex: null },
      },
    ];
    const second = emptyAnalysis();
    second.positions = first.positions;
    second.syllabus = first.syllabus;
    const merged = consolidateAnalyses([first, second]);
    expect(merged.positions).toHaveLength(1);
    expect(merged.syllabus).toHaveLength(1);
  });

  it("usa armazenamento local quando o driver remoto não tem credenciais", () => {
    const previous = {
      STORAGE_DRIVER: process.env.STORAGE_DRIVER,
      S3_BUCKET: process.env.S3_BUCKET,
      S3_REGION: process.env.S3_REGION,
      S3_ACCESS_KEY_ID: process.env.S3_ACCESS_KEY_ID,
      S3_SECRET_ACCESS_KEY: process.env.S3_SECRET_ACCESS_KEY,
    };
    process.env.STORAGE_DRIVER = "s3";
    delete process.env.S3_BUCKET;
    delete process.env.S3_REGION;
    delete process.env.S3_ACCESS_KEY_ID;
    delete process.env.S3_SECRET_ACCESS_KEY;
    expect(storageDriver()).toBe("local");
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
});
