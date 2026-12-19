import { distributeSchedule, type AvailabilityInput, type ScheduleResult, type ScheduleTopic } from "@/lib/domain/schedule";

export function generateStudySchedule(
  topics: ScheduleTopic[],
  availability: AvailabilityInput,
  start: Date,
  examDate: Date | null,
): ScheduleResult {
  return distributeSchedule(topics, availability, start, examDate);
}
