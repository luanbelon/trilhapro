import { addCalendarDays } from "@/lib/domain/dates";
import type { ReviewRating } from "@prisma/client";

export const DEFAULT_REVIEW_OFFSETS = [1, 7, 30];

export function reviewDueDates(completedAt: Date, offsets: number[] = DEFAULT_REVIEW_OFFSETS): Date[] {
  return offsets.map((offset) => addCalendarDays(completedAt, offset));
}

export function shouldScheduleReview(dueAt: Date, examDate: Date | null): boolean {
  if (!examDate) return true;
  return dueAt.getTime() <= examDate.getTime();
}

export function nextReviewOffset(rating: ReviewRating, currentOffset: number): number {
  if (rating === "FORGOT" || rating === "HARD") {
    return Math.max(1, Math.floor(currentOffset / 2));
  }
  if (rating === "REGULAR") {
    return currentOffset;
  }
  if (rating === "EASY") {
    return Math.round(currentOffset * 1.5);
  }
  return currentOffset * 2;
}
