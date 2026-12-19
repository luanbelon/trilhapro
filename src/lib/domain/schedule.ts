export type ScheduleTopic = {
  id: string;
  subjectId: string;
  subjectName: string;
  title: string;
  estimatedMinutes: number;
  priorityWeight: number;
  completed: boolean;
};

export type AvailabilityInput = {
  weekdays: number[];
  hoursPerDay: number;
  reserveReviewMinutes: number;
  reserveQuestionMinutes: number;
};

export type PlannedActivity = {
  topicId: string;
  subjectId: string;
  title: string;
  type: "THEORY" | "QUESTIONS" | "REVIEW";
  date: string;
  estimatedMinutes: number;
};

export type ScheduleResult = {
  activities: PlannedActivity[];
  leftover: ScheduleTopic[];
  studyDays: string[];
  availableMinutes: number;
};

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function listStudyDays(start: Date, end: Date | null, weekdays: number[], cycleDays = 28): Date[] {
  const days: Date[] = [];
  const cursor = new Date(start);
  cursor.setHours(0, 0, 0, 0);
  const last = end ? new Date(end) : new Date(cursor.getTime() + cycleDays * 86400000);
  last.setHours(0, 0, 0, 0);
  while (cursor <= last) {
    if (weekdays.includes(cursor.getDay())) {
      days.push(new Date(cursor));
    }
    cursor.setDate(cursor.getDate() + 1);
  }
  return days;
}

export function distributeSchedule(
  topics: ScheduleTopic[],
  availability: AvailabilityInput,
  start: Date,
  examDate: Date | null,
): ScheduleResult {
  const pending = topics
    .filter((topic) => !topic.completed)
    .sort((a, b) => b.priorityWeight - a.priorityWeight || a.subjectName.localeCompare(b.subjectName, "pt-BR"));

  const studyDays = listStudyDays(start, examDate, availability.weekdays);
  const dailyBudget = Math.max(
    0,
    Math.round(availability.hoursPerDay * 60) - availability.reserveReviewMinutes - availability.reserveQuestionMinutes,
  );
  const availableMinutes = studyDays.length * Math.round(availability.hoursPerDay * 60);
  const activities: PlannedActivity[] = [];
  const leftover: ScheduleTopic[] = [];
  let topicIndex = 0;
  let lastSubject: string | null = null;

  for (const day of studyDays) {
    let remaining = dailyBudget;
    const date = isoDate(day);

    if (availability.reserveReviewMinutes > 0) {
      activities.push({
        topicId: "",
        subjectId: "",
        title: "Revisão do dia",
        type: "REVIEW",
        date,
        estimatedMinutes: availability.reserveReviewMinutes,
      });
    }
    if (availability.reserveQuestionMinutes > 0) {
      activities.push({
        topicId: "",
        subjectId: "",
        title: "Questões do dia",
        type: "QUESTIONS",
        date,
        estimatedMinutes: availability.reserveQuestionMinutes,
      });
    }

    while (remaining > 0 && topicIndex < pending.length) {
      let chosen = topicIndex;
      if (lastSubject && pending[topicIndex]?.subjectId === lastSubject) {
        const alternate = pending.findIndex(
          (topic, index) => index >= topicIndex && topic.subjectId !== lastSubject,
        );
        if (alternate >= 0) chosen = alternate;
      }
      const topic = pending[chosen];
      if (!topic) break;
      if (topic.estimatedMinutes > remaining) {
        if (remaining < dailyBudget) break;
        leftover.push(topic);
        pending.splice(chosen, 1);
        topicIndex = 0;
        continue;
      }
      activities.push({
        topicId: topic.id,
        subjectId: topic.subjectId,
        title: topic.title,
        type: "THEORY",
        date,
        estimatedMinutes: topic.estimatedMinutes,
      });
      remaining -= topic.estimatedMinutes;
      lastSubject = topic.subjectId;
      pending.splice(chosen, 1);
      topicIndex = 0;
    }
  }

  leftover.push(...pending);
  return {
    activities,
    leftover,
    studyDays: studyDays.map(isoDate),
    availableMinutes,
  };
}

export function planViability(neededMinutes: number, availableMinutes: number): number {
  if (neededMinutes <= 0) return 100;
  if (availableMinutes <= 0) return 0;
  return Math.min(100, Math.round((availableMinutes / neededMinutes) * 100));
}
