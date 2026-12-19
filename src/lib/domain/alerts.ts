import { daysUntil } from "@/lib/domain/dates";
import type {
  InterestStatus,
  PaymentStatus,
  RegistrationStatus,
} from "@prisma/client";

export type AlertKind =
  | "REGISTRATION_OPENING"
  | "REGISTRATION_CLOSING"
  | "PAYMENT_DEADLINE"
  | "EXAM"
  | "REVIEW";

export type GeneratedAlert = {
  eventKey: string;
  kind: AlertKind;
  title: string;
  body: string;
  daysRemaining: number;
  critical: boolean;
  href: string;
};

export type ContestAlertContext = {
  contestId: string;
  contestName: string;
  interestStatus: InterestStatus;
  archived: boolean;
  registrationStatus: RegistrationStatus;
  paymentStatus: PaymentStatus;
  registrationStart: Date | null;
  registrationEnd: Date | null;
  paymentDeadline: Date | null;
  examDate: Date | null;
  registrationLink: string | null;
  pendingReviews: number;
};

const OPENING_DAYS = [7, 3, 1, 0];
const CLOSING_DAYS = [15, 7, 3, 2, 1, 0];
const PAYMENT_DAYS = [5, 3, 1, 0];
const EXAM_DAYS = [60, 30, 15, 7, 3, 1, 0];

function pickMostRelevant(days: number, windows: number[]): number | null {
  if (days < 0) return null;
  const applicable = windows.filter((window) => days <= window);
  if (applicable.length === 0) return null;
  return Math.min(...applicable);
}

function registered(status: RegistrationStatus): boolean {
  return status === "SUBMITTED" || status === "CONFIRMED";
}

function paymentSettled(status: PaymentStatus): boolean {
  return status === "PAID" || status === "WAIVER_GRANTED" || status === "NOT_APPLICABLE";
}

export function generateContestAlerts(
  contest: ContestAlertContext,
  today: Date = new Date(),
): GeneratedAlert[] {
  if (contest.archived || contest.interestStatus === "NOT_INTERESTED") {
    return [];
  }

  const alerts: GeneratedAlert[] = [];
  const href = `/concursos/${contest.contestId}`;

  if (contest.registrationStart) {
    const days = daysUntil(contest.registrationStart, today);
    const window = pickMostRelevant(days, OPENING_DAYS);
    if (window !== null && !registered(contest.registrationStatus) && contest.registrationStatus !== "CLOSED") {
      alerts.push({
        eventKey: `${contest.contestId}:REGISTRATION_OPENING`,
        kind: "REGISTRATION_OPENING",
        title:
          days === 0
            ? `Inscrições de ${contest.contestName} abrem hoje`
            : `Inscrições de ${contest.contestName} abrem em ${days} dia${days === 1 ? "" : "s"}`,
        body: "Acompanhe a abertura e confira o horário no edital.",
        daysRemaining: days,
        critical: days <= 1,
        href,
      });
    }
  }

  if (contest.registrationEnd && !registered(contest.registrationStatus)) {
    const days = daysUntil(contest.registrationEnd, today);
    const window = pickMostRelevant(days, CLOSING_DAYS);
    if (window !== null && contest.registrationStatus !== "CLOSED" && contest.registrationStatus !== "NOT_SUBMITTED") {
      alerts.push({
        eventKey: `${contest.contestId}:REGISTRATION_CLOSING`,
        kind: "REGISTRATION_CLOSING",
        title:
          days === 0
            ? `Último dia de inscrição: ${contest.contestName}`
            : `Inscrições de ${contest.contestName} encerram em ${days} dia${days === 1 ? "" : "s"}`,
        body: "A inscrição ainda não foi marcada como realizada.",
        daysRemaining: days,
        critical: days <= 2,
        href,
      });
    }
  }

  if (contest.paymentDeadline && !paymentSettled(contest.paymentStatus) && registered(contest.registrationStatus)) {
    const days = daysUntil(contest.paymentDeadline, today);
    const window = pickMostRelevant(days, PAYMENT_DAYS);
    if (window !== null) {
      alerts.push({
        eventKey: `${contest.contestId}:PAYMENT_DEADLINE`,
        kind: "PAYMENT_DEADLINE",
        title:
          days === 0
            ? `Último dia para pagar a inscrição de ${contest.contestName}`
            : `Pagamento de ${contest.contestName} vence em ${days} dia${days === 1 ? "" : "s"}`,
        body: "O pagamento ou a isenção ainda não foi confirmado.",
        daysRemaining: days,
        critical: days <= 1,
        href,
      });
    }
  }

  if (contest.examDate && contest.interestStatus === "INTERESTED") {
    const days = daysUntil(contest.examDate, today);
    const window = pickMostRelevant(days, EXAM_DAYS);
    if (window !== null) {
      alerts.push({
        eventKey: `${contest.contestId}:EXAM`,
        kind: "EXAM",
        title:
          days === 0
            ? `A prova de ${contest.contestName} é hoje`
            : `Faltam ${days} dia${days === 1 ? "" : "s"} para a prova de ${contest.contestName}`,
        body: "Revise o cronograma e os pontos pendentes.",
        daysRemaining: days,
        critical: days <= 7,
        href,
      });
    }
  }

  if (contest.pendingReviews > 0 && contest.interestStatus === "INTERESTED") {
    alerts.push({
      eventKey: `${contest.contestId}:REVIEW`,
      kind: "REVIEW",
      title: `${contest.pendingReviews} revis${contest.pendingReviews === 1 ? "ão pendente" : "ões pendentes"} em ${contest.contestName}`,
      body: "Há revisões vencidas ou previstas para hoje.",
      daysRemaining: 0,
      critical: contest.pendingReviews >= 3,
      href: "/revisoes",
    });
  }

  return alerts.sort((a, b) => a.daysRemaining - b.daysRemaining);
}

export function mostRelevantAlert(alerts: GeneratedAlert[]): GeneratedAlert[] {
  const byKey = new Map<string, GeneratedAlert>();
  for (const alert of alerts) {
    const current = byKey.get(alert.eventKey);
    if (!current || alert.daysRemaining < current.daysRemaining) {
      byKey.set(alert.eventKey, alert);
    }
  }
  return [...byKey.values()].sort((a, b) => a.daysRemaining - b.daysRemaining);
}
