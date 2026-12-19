import { prisma } from "@/lib/db";
import { generateContestAlerts, type ContestAlertContext } from "@/lib/domain/alerts";
import type { DateKind, NotificationType } from "@prisma/client";

function dateOf(dates: Array<{ kind: DateKind; date: Date | null }>, kind: DateKind): Date | null {
  return dates.find((item) => item.kind === kind)?.date ?? null;
}

function notificationType(kind: string): NotificationType {
  if (kind === "REGISTRATION_OPENING") return "REGISTRATION_OPENING";
  if (kind === "REGISTRATION_CLOSING") return "REGISTRATION_CLOSING";
  if (kind === "PAYMENT_DEADLINE") return "PAYMENT_DEADLINE";
  if (kind === "EXAM") return "EXAM";
  return "REVIEW";
}

export async function refreshUserAlerts(userId: string): Promise<void> {
  const contests = await prisma.contest.findMany({
    where: { userId },
    include: {
      dates: true,
      registration: true,
    },
  });

  const today = new Date();
  for (const contest of contests) {
    const pendingReviews = await prisma.review.count({
      where: {
        userId,
        status: "PENDING",
        dueAt: { lte: new Date(today.getTime() + 86400000) },
        topic: { module: { subject: { trail: { contestId: contest.id } } } },
      },
    });

    const context: ContestAlertContext = {
      contestId: contest.id,
      contestName: contest.name,
      interestStatus: contest.interestStatus,
      archived: Boolean(contest.archivedAt) || contest.interestStatus === "NOT_INTERESTED",
      registrationStatus: contest.registration?.status ?? "WAITING_OPENING",
      paymentStatus: contest.registration?.paymentStatus ?? "NOT_APPLICABLE",
      registrationStart: dateOf(contest.dates, "REGISTRATION_START"),
      registrationEnd: dateOf(contest.dates, "REGISTRATION_END"),
      paymentDeadline: dateOf(contest.dates, "PAYMENT_DEADLINE"),
      examDate: dateOf(contest.dates, "OBJECTIVE_EXAM"),
      registrationLink: contest.registrationLink,
      pendingReviews,
    };

    const alerts = generateContestAlerts(context, today);
    for (const alert of alerts) {
      await prisma.notification.upsert({
        where: { userId_eventKey: { userId, eventKey: alert.eventKey } },
        update: {
          title: alert.title,
          body: alert.body,
          href: alert.href,
          critical: alert.critical,
          type: notificationType(alert.kind),
        },
        create: {
          userId,
          contestId: contest.id,
          type: notificationType(alert.kind),
          title: alert.title,
          body: alert.body,
          eventKey: alert.eventKey,
          href: alert.href,
          critical: alert.critical,
        },
      });
    }
  }
}
