import { PrismaClient, type KnowledgeLevel } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function addDays(base: Date, days: number): Date {
  const date = new Date(base);
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return date;
}

async function main() {
  if (process.env.NODE_ENV === "production" && process.env.DEMO_MODE !== "true") {
    console.log("Seed de demonstração ignorado em produção.");
    return;
  }
  if (process.env.DEMO_MODE === "false") {
    console.log("DEMO_MODE=false: seed de demonstração não executado.");
    return;
  }

  const email = process.env.AUTH_EMAIL || "demo@trilhapro.local";
  const password = process.env.AUTH_PASSWORD || "trilhapro-demo";
  const name = process.env.AUTH_NAME || "Luan Santos";
  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.upsert({
    where: { email },
    update: { name, passwordHash },
    create: { email, name, passwordHash },
  });

  await prisma.userSettings.upsert({
    where: { userId: user.id },
    update: {},
    create: {
      userId: user.id,
      alertLeadTimes: {
        opening: [7, 3, 1, 0],
        closing: [15, 7, 3, 2, 1, 0],
        payment: [5, 3, 1, 0],
        exam: [60, 30, 15, 7, 3, 1, 0],
      },
    },
  });

  await prisma.notificationPreference.createMany({
    data: [
      { userId: user.id, channel: "IN_APP", enabled: true },
      { userId: user.id, channel: "EMAIL", enabled: false },
      { userId: user.id, channel: "PUSH", enabled: false },
      { userId: user.id, channel: "WHATSAPP", enabled: false },
    ],
    skipDuplicates: true,
  });

  const existingDemo = await prisma.contest.count({ where: { userId: user.id, isDemo: true } });
  if (existingDemo > 0) {
    console.log("Seed de demonstração já existe.");
    return;
  }

  const today = new Date();

  const preparing = await prisma.contest.create({
    data: {
      userId: user.id,
      name: "Concurso Demonstração — Analista Administrativo",
      agency: "Instituto Exemplo de Gestão",
      acronym: "IEG",
      noticeNumber: "001/2026",
      year: 2026,
      examBoard: "Banca Demonstrativa",
      contestType: "Efetivo",
      geographicScope: "Nacional",
      states: ["DF"],
      officialSite: "https://exemplo.trilhapro.local",
      registrationLink: "https://exemplo.trilhapro.local/inscricao",
      executiveSummary:
        "Dados fictícios de demonstração. Este concurso não existe e não deve ser tratado como edital real.",
      totalImmediateVacancies: 12,
      salaryMin: 6500,
      salaryMax: 8200,
      educationSummary: "Nível superior",
      processingStatus: "COMPLETED",
      interestStatus: "INTERESTED",
      isDemo: true,
      analysisSource: "demo-seed",
    },
  });

  const analyst = await prisma.position.create({
    data: {
      contestId: preparing.id,
      name: "Analista Administrativo",
      education: "Nível superior",
      initialPay: 6500,
      immediateVacancies: 8,
      reserveList: 20,
      area: "Administração",
    },
  });
  await prisma.position.create({
    data: {
      contestId: preparing.id,
      name: "Analista de Tecnologia",
      education: "Nível superior",
      initialPay: 8200,
      immediateVacancies: 4,
      reserveList: 10,
      area: "Tecnologia",
    },
  });

  await prisma.importantDate.createMany({
    data: [
      { contestId: preparing.id, kind: "REGISTRATION_START", title: "Início das inscrições", date: addDays(today, -5), timeInformed: false },
      { contestId: preparing.id, kind: "REGISTRATION_END", title: "Fim das inscrições", date: addDays(today, 10), timeInformed: false },
      { contestId: preparing.id, kind: "PAYMENT_DEADLINE", title: "Pagamento da inscrição", date: addDays(today, 12), timeInformed: false },
      { contestId: preparing.id, kind: "OBJECTIVE_EXAM", title: "Prova objetiva", date: addDays(today, 30), timeInformed: false },
    ],
  });
  await prisma.attentionPoint.create({
    data: {
      contestId: preparing.id,
      category: "requisito",
      title: "Diploma de nível superior",
      description: "Dado fictício de demonstração: confirme a formação exigida no edital real.",
      severity: "warning",
    },
  });
  await prisma.position.update({
    where: { id: analyst.id },
    data: {
      requiredTraining: "Diploma de graduação",
      additionalRequirements: "Requisito fictício de demonstração",
    },
  });
  await prisma.positionLocation.create({
    data: { positionId: analyst.id, city: "Brasília", state: "DF" },
  });

  await prisma.examStage.create({
    data: {
      contestId: preparing.id,
      name: "Prova objetiva",
      examType: "Múltipla escolha",
      questionCount: 60,
      durationMinutes: 240,
      subjects: {
        create: [
          { name: "Língua Portuguesa", questionCount: 20, weight: 1 },
          { name: "Direito Administrativo", questionCount: 20, weight: 2 },
        ],
      },
    },
  });

  const syllabus = await prisma.syllabusItem.createManyAndReturn({
    data: [
      {
        contestId: preparing.id,
        positionId: analyst.id,
        knowledgeGroup: "Conhecimentos básicos",
        subject: "Língua Portuguesa",
        topic: "Interpretação de textos",
        originalWording: "Interpretação de textos.",
        hierarchyPath: "Conhecimentos básicos > Língua Portuguesa > Interpretação de textos",
      },
      {
        contestId: preparing.id,
        positionId: analyst.id,
        knowledgeGroup: "Conhecimentos básicos",
        subject: "Língua Portuguesa",
        topic: "Concordância verbal e nominal",
        originalWording: "Concordância verbal e nominal.",
        hierarchyPath: "Conhecimentos básicos > Língua Portuguesa > Concordância verbal e nominal",
      },
      {
        contestId: preparing.id,
        positionId: analyst.id,
        knowledgeGroup: "Conhecimentos específicos",
        subject: "Direito Administrativo",
        topic: "Atos administrativos",
        originalWording: "Atos administrativos: conceito, atributos e extinção.",
        hierarchyPath: "Conhecimentos específicos > Direito Administrativo > Atos administrativos",
      },
    ],
  });

  await prisma.contestParticipation.create({
    data: {
      userId: user.id,
      contestId: preparing.id,
      positionId: analyst.id,
      interestStatus: "INTERESTED",
      requirementsConfirmed: true,
      trailConfirmed: true,
    },
  });
  await prisma.registration.create({
    data: {
      userId: user.id,
      contestId: preparing.id,
      status: "CONFIRMED",
      paymentStatus: "PENDING",
      registrationNumber: "DEMO-1001",
    },
  });
  await prisma.studyAvailability.create({
    data: {
      userId: user.id,
      contestId: preparing.id,
      hoursPerDay: 3,
      weekdays: [1, 2, 3, 4, 5],
      preferredSessionMinutes: 50,
      studyOnWeekends: false,
      knowledgeBySubject: {
        "Língua Portuguesa": "INTERMEDIATE",
        "Direito Administrativo": "BASIC",
      } satisfies Record<string, KnowledgeLevel>,
    },
  });

  const trail = await prisma.studyTrail.create({
    data: {
      userId: user.id,
      contestId: preparing.id,
      positionId: analyst.id,
      generationSource: "demo-seed",
      coveragePercent: 100,
      estimatedHours: 8,
      viabilityPercent: 90,
    },
  });
  const subjectPt = await prisma.studySubject.create({
    data: {
      trailId: trail.id,
      name: "Língua Portuguesa",
      priority: "HIGH",
      knowledgeLevel: "INTERMEDIATE",
      estimatedMinutes: 120,
      color: "#4F46E5",
    },
  });
  const subjectAdm = await prisma.studySubject.create({
    data: {
      trailId: trail.id,
      name: "Direito Administrativo",
      priority: "VERY_HIGH",
      knowledgeLevel: "BASIC",
      estimatedMinutes: 90,
      color: "#0EA5E9",
      sortOrder: 1,
    },
  });
  const modulePt = await prisma.studyModule.create({ data: { subjectId: subjectPt.id, title: "Leitura e gramática" } });
  const moduleAdm = await prisma.studyModule.create({ data: { subjectId: subjectAdm.id, title: "Atos administrativos" } });

  const topicDone = await prisma.studyTopic.create({
    data: {
      moduleId: modulePt.id,
      syllabusItemId: syllabus[0].id,
      title: "Interpretação de textos",
      originalNoticeText: syllabus[0].originalWording,
      status: "COMPLETED",
      theoryDone: true,
      questionsDone: true,
      masteryPercent: 70,
      completedAt: addDays(today, -2),
      estimatedMinutes: 50,
      suggestedOrder: 0,
    },
  });
  const topicOpen = await prisma.studyTopic.create({
    data: {
      moduleId: modulePt.id,
      syllabusItemId: syllabus[1].id,
      title: "Concordância verbal e nominal",
      originalNoticeText: syllabus[1].originalWording,
      status: "IN_PROGRESS",
      estimatedMinutes: 50,
      suggestedOrder: 1,
    },
  });
  await prisma.studyTopic.create({
    data: {
      moduleId: moduleAdm.id,
      syllabusItemId: syllabus[2].id,
      title: "Atos administrativos",
      originalNoticeText: syllabus[2].originalWording,
      status: "NOT_STARTED",
      estimatedMinutes: 60,
      suggestedOrder: 2,
    },
  });

  const schedule = await prisma.studySchedule.create({
    data: { userId: user.id, contestId: preparing.id, trailId: trail.id },
  });
  await prisma.studyActivity.createMany({
    data: [
      {
        scheduleId: schedule.id,
        topicId: topicOpen.id,
        title: "Concordância verbal e nominal",
        type: "THEORY",
        estimatedMinutes: 50,
        scheduledDate: addDays(today, 0),
        status: "PENDING",
      },
      {
        scheduleId: schedule.id,
        title: "Revisão do dia",
        type: "REVIEW",
        estimatedMinutes: 30,
        scheduledDate: addDays(today, 0),
      },
    ],
  });

  await prisma.review.create({
    data: {
      userId: user.id,
      topicId: topicDone.id,
      dueAt: addDays(today, 0),
      offsetDays: 1,
      status: "PENDING",
    },
  });
  await prisma.studySession.create({
    data: {
      userId: user.id,
      topicId: topicDone.id,
      status: "COMPLETED",
      startedAt: addDays(today, -2),
      endedAt: addDays(today, -2),
      accumulatedSeconds: 45 * 60,
    },
  });
  await prisma.questionPerformance.create({
    data: {
      userId: user.id,
      topicId: topicDone.id,
      subjectName: "Língua Portuguesa",
      solved: 20,
      correct: 15,
      wrong: 5,
      accuracy: 75,
    },
  });

  const opening = await prisma.contest.create({
    data: {
      userId: user.id,
      name: "Concurso Demonstração — Inscrições amanhã",
      agency: "Fundação Demonstrativa",
      examBoard: "Banca Demonstrativa",
      processingStatus: "COMPLETED",
      interestStatus: "DECIDE_LATER",
      isDemo: true,
      analysisSource: "demo-seed",
      executiveSummary: "Concurso fictício com abertura de inscrição amanhã.",
    },
  });
  await prisma.importantDate.create({
    data: {
      contestId: opening.id,
      kind: "REGISTRATION_START",
      title: "Abertura das inscrições",
      date: addDays(today, 1),
      timeInformed: false,
    },
  });
  await prisma.registration.create({
    data: { userId: user.id, contestId: opening.id, status: "WAITING_OPENING" },
  });

  const closing = await prisma.contest.create({
    data: {
      userId: user.id,
      name: "Concurso Demonstração — Inscrição em 2 dias",
      agency: "Companhia Demonstrativa",
      examBoard: "Banca Demonstrativa",
      processingStatus: "COMPLETED",
      interestStatus: "INTERESTED",
      isDemo: true,
      analysisSource: "demo-seed",
      executiveSummary: "Concurso fictício com encerramento de inscrição em dois dias.",
    },
  });
  await prisma.importantDate.createMany({
    data: [
      { contestId: closing.id, kind: "REGISTRATION_START", title: "Início das inscrições", date: addDays(today, -10), timeInformed: false },
      { contestId: closing.id, kind: "REGISTRATION_END", title: "Fim das inscrições", date: addDays(today, 2), timeInformed: false },
    ],
  });
  await prisma.registration.create({
    data: { userId: user.id, contestId: closing.id, status: "OPEN", paymentStatus: "PENDING" },
  });

  const waiting = await prisma.contest.create({
    data: {
      userId: user.id,
      name: "Concurso Demonstração — Aguardando decisão",
      agency: "Agência Demonstrativa",
      examBoard: "Banca Demonstrativa",
      processingStatus: "COMPLETED",
      interestStatus: "UNDECIDED",
      isDemo: true,
      analysisSource: "demo-seed",
      executiveSummary: "Concurso fictício aguardando decisão de participação.",
    },
  });
  await prisma.position.create({
    data: { contestId: waiting.id, name: "Técnico Demonstrativo", education: "Nível médio", initialPay: 3200, immediateVacancies: 5 },
  });

  const archived = await prisma.contest.create({
    data: {
      userId: user.id,
      name: "Concurso Demonstração — Arquivado",
      agency: "Órgão Demonstrativo",
      processingStatus: "COMPLETED",
      interestStatus: "NOT_INTERESTED",
      archivedAt: today,
      isDemo: true,
      analysisSource: "demo-seed",
      executiveSummary: "Concurso fictício arquivado após desinteresse.",
    },
  });
  await prisma.contestParticipation.create({
    data: { userId: user.id, contestId: archived.id, interestStatus: "NOT_INTERESTED" },
  });

  console.log("Seed de demonstração concluído.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
