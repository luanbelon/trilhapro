export type TopicProgressInput = {
  status: string;
  masteryPercent: number;
};

export function topicCompletionPercent(topics: TopicProgressInput[]): number {
  if (topics.length === 0) return 0;
  const completed = topics.filter((topic) => topic.status === "COMPLETED").length;
  return Math.round((completed / topics.length) * 100);
}

export function averageMastery(topics: TopicProgressInput[]): number {
  if (topics.length === 0) return 0;
  const total = topics.reduce((sum, topic) => sum + topic.masteryPercent, 0);
  return Math.round(total / topics.length);
}

export function accuracyPercent(correct: number, solved: number): number {
  if (solved <= 0) return 0;
  return Math.round((correct / solved) * 10000) / 100;
}

export function syllabusCoveragePercent(officialItemIds: string[], coveredItemIds: string[]): number {
  if (officialItemIds.length === 0) return 0;
  const covered = new Set(coveredItemIds);
  const hit = officialItemIds.filter((id) => covered.has(id)).length;
  return Math.round((hit / officialItemIds.length) * 10000) / 100;
}
