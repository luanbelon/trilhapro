import { differenceInCalendarDays, startOfDay } from "date-fns";

export function daysUntil(target: Date, today: Date = new Date()): number {
  return differenceInCalendarDays(startOfDay(target), startOfDay(today));
}

export function isSameDay(a: Date, b: Date): boolean {
  return daysUntil(a, b) === 0;
}

export function addCalendarDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function dateOnly(value: Date): Date {
  return startOfDay(value);
}

export type DeadlineInput = {
  date: Date;
  localTime: string | null;
  timeInformed: boolean;
  timezone: string | null;
  timezoneAssumed: boolean;
};

export function describeDeadline(input: DeadlineInput): string {
  if (!input.timeInformed || !input.localTime) {
    return "Horário não informado no edital. Confira o documento oficial.";
  }
  const zone = input.timezoneAssumed
    ? `${input.timezone ?? "America/Sao_Paulo"} (fuso presumido)`
    : (input.timezone ?? "fuso informado no edital");
  return `${input.localTime} · ${zone}`;
}
