import type { NoticeAnalysis } from "@/lib/ai/schemas/notice";

function keyOf(parts: Array<string | number | null | undefined>): string {
  return parts.map((part) => String(part ?? "").trim().toLowerCase()).join("|");
}

function prefer<T>(current: T, incoming: T): T {
  if (current === null || current === undefined || current === "") return incoming;
  return current;
}

export function emptyAnalysis(): NoticeAnalysis {
  return {
    general: {
      name: null,
      agency: null,
      acronym: null,
      noticeNumber: null,
      year: null,
      examBoard: null,
      contestType: null,
      geographicScope: null,
      states: [],
      municipalities: [],
      officialSite: null,
      registrationLink: null,
      publicationDate: null,
      validityPeriod: null,
      extensionPossibility: null,
      hiringRegime: null,
      executiveSummary: null,
      source: null,
    },
    positions: [],
    dates: [],
    examStages: [],
    syllabus: [],
    attentionPoints: [],
    inconsistencies: [],
    documentAssessment: {
      isPublicExamNotice: false,
      incomplete: false,
      missingAnnexes: false,
      unreadable: false,
      notes: null,
    },
  };
}

export function mergeGeneral(base: NoticeAnalysis["general"], incoming: NoticeAnalysis["general"]): NoticeAnalysis["general"] {
  return {
    name: prefer(base.name, incoming.name),
    agency: prefer(base.agency, incoming.agency),
    acronym: prefer(base.acronym, incoming.acronym),
    noticeNumber: prefer(base.noticeNumber, incoming.noticeNumber),
    year: prefer(base.year, incoming.year),
    examBoard: prefer(base.examBoard, incoming.examBoard),
    contestType: prefer(base.contestType, incoming.contestType),
    geographicScope: prefer(base.geographicScope, incoming.geographicScope),
    states: [...new Set([...base.states, ...incoming.states])],
    municipalities: [...new Set([...base.municipalities, ...incoming.municipalities])],
    officialSite: prefer(base.officialSite, incoming.officialSite),
    registrationLink: prefer(base.registrationLink, incoming.registrationLink),
    publicationDate: prefer(base.publicationDate, incoming.publicationDate),
    validityPeriod: prefer(base.validityPeriod, incoming.validityPeriod),
    extensionPossibility: prefer(base.extensionPossibility, incoming.extensionPossibility),
    hiringRegime: prefer(base.hiringRegime, incoming.hiringRegime),
    executiveSummary: prefer(base.executiveSummary, incoming.executiveSummary),
    source: base.source ?? incoming.source,
  };
}

export function mergePositions(
  base: NoticeAnalysis["positions"],
  incoming: NoticeAnalysis["positions"],
): NoticeAnalysis["positions"] {
  const map = new Map(base.map((item) => [keyOf([item.code, item.name, item.area, item.specialty]), item]));
  for (const item of incoming) {
    const key = keyOf([item.code, item.name, item.area, item.specialty]);
    const current = map.get(key);
    if (!current) {
      map.set(key, item);
      continue;
    }
    map.set(key, {
      ...current,
      education: prefer(current.education, item.education),
      initialPay: prefer(current.initialPay, item.initialPay),
      immediateVacancies: prefer(current.immediateVacancies, item.immediateVacancies),
      reserveList: prefer(current.reserveList, item.reserveList),
      locations: current.locations.length ? current.locations : item.locations,
      reservedVacancies: current.reservedVacancies.length ? current.reservedVacancies : item.reservedVacancies,
    });
  }
  return [...map.values()];
}

export function mergeDates(base: NoticeAnalysis["dates"], incoming: NoticeAnalysis["dates"]): NoticeAnalysis["dates"] {
  const map = new Map(base.map((item) => [keyOf([item.kind, item.title, item.date, item.roleName, item.location]), item]));
  for (const item of incoming) {
    const key = keyOf([item.kind, item.title, item.date, item.roleName, item.location]);
    if (!map.has(key)) map.set(key, item);
  }
  return [...map.values()];
}

export function mergeExamStages(
  base: NoticeAnalysis["examStages"],
  incoming: NoticeAnalysis["examStages"],
): NoticeAnalysis["examStages"] {
  const map = new Map(base.map((item) => [keyOf([item.name, item.roleName, item.examType]), item]));
  for (const item of incoming) {
    const key = keyOf([item.name, item.roleName, item.examType]);
    const current = map.get(key);
    if (!current) {
      map.set(key, item);
      continue;
    }
    const subjects = [...current.subjects];
    for (const subject of item.subjects) {
      if (!subjects.some((existing) => existing.name.toLowerCase() === subject.name.toLowerCase())) {
        subjects.push(subject);
      }
    }
    map.set(key, { ...current, subjects });
  }
  return [...map.values()];
}

export function mergeSyllabus(
  base: NoticeAnalysis["syllabus"],
  incoming: NoticeAnalysis["syllabus"],
): NoticeAnalysis["syllabus"] {
  const map = new Map(
    base.map((item) => [keyOf([item.roleName, item.subject, item.topic, item.subtopic, item.originalWording]), item]),
  );
  for (const item of incoming) {
    const key = keyOf([item.roleName, item.subject, item.topic, item.subtopic, item.originalWording]);
    if (!map.has(key)) map.set(key, item);
  }
  return [...map.values()];
}

export function consolidateAnalyses(parts: NoticeAnalysis[]): NoticeAnalysis {
  return parts.reduce((acc, part) => {
    acc.general = mergeGeneral(acc.general, part.general);
    acc.positions = mergePositions(acc.positions, part.positions);
    acc.dates = mergeDates(acc.dates, part.dates);
    acc.examStages = mergeExamStages(acc.examStages, part.examStages);
    acc.syllabus = mergeSyllabus(acc.syllabus, part.syllabus);
    acc.attentionPoints = [
      ...acc.attentionPoints,
      ...part.attentionPoints.filter(
        (item) => !acc.attentionPoints.some((existing) => keyOf([existing.title, existing.description]) === keyOf([item.title, item.description])),
      ),
    ];
    acc.inconsistencies = [
      ...acc.inconsistencies,
      ...part.inconsistencies.filter(
        (item) => !acc.inconsistencies.some((existing) => existing.description === item.description),
      ),
    ];
    acc.documentAssessment = {
      isPublicExamNotice: acc.documentAssessment.isPublicExamNotice || part.documentAssessment.isPublicExamNotice,
      incomplete: acc.documentAssessment.incomplete || part.documentAssessment.incomplete,
      missingAnnexes: acc.documentAssessment.missingAnnexes || part.documentAssessment.missingAnnexes,
      unreadable: acc.documentAssessment.unreadable || part.documentAssessment.unreadable,
      notes: prefer(acc.documentAssessment.notes, part.documentAssessment.notes),
    };
    return acc;
  }, emptyAnalysis());
}
