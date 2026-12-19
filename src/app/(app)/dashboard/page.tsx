import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { daysUntil } from "@/lib/domain/dates";
import { formatDate, formatHours, formatMoney } from "@/lib/format";
import { ACTIVITY_STATUS_LABEL, INTEREST_LABEL, REGISTRATION_LABEL } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { completeActivityAction } from "@/lib/actions/study";
import { dismissNotificationAction, markNotificationReadAction } from "@/lib/actions/contests";
import { HoursChart } from "@/components/charts/hours-chart";
import { decimalToNumber } from "@/lib/utils";

export default async function DashboardPage() {
  const session = await requireSession();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekAgo = new Date(today);
  weekAgo.setDate(weekAgo.getDate() - 6);

  const contests = await prisma.contest.findMany({
    where: { userId: session.id, archivedAt: null },
    include: {
      dates: true,
      registration: true,
      participation: { include: { position: true } },
      trails: { include: { subjects: { include: { modules: { include: { topics: true } } } } } },
    },
  });
  const notifications = await prisma.notification.findMany({
    where: {
      userId: session.id,
      OR: [{ dismissedUntil: null }, { dismissedUntil: { lt: new Date() } }],
    },
    orderBy: [{ critical: "desc" }, { createdAt: "desc" }],
    take: 8,
  });
  const activities = await prisma.studyActivity.findMany({
    where: { schedule: { userId: session.id }, scheduledDate: today },
    include: { topic: { include: { module: { include: { subject: { include: { trail: { include: { contest: true } } } } } } } } },
    orderBy: { sortOrder: "asc" },
  });
  const sessions = await prisma.studySession.findMany({
    where: { userId: session.id, startedAt: { gte: weekAgo } },
  });
  const pendingReviews = await prisma.review.count({
    where: { userId: session.id, status: "PENDING", dueAt: { lte: new Date() } },
  });

  const preparing = contests.filter((contest) => contest.interestStatus === "INTERESTED").length;
  const waiting = contests.filter((contest) => contest.interestStatus === "UNDECIDED" || contest.interestStatus === "DECIDE_LATER").length;
  const openRegs = contests.filter((contest) => contest.registration?.status === "OPEN").length;
  const closingSoon = contests.filter((contest) => {
    const end = contest.dates.find((item) => item.kind === "REGISTRATION_END")?.date;
    return end ? daysUntil(end) >= 0 && daysUntil(end) <= 7 : false;
  }).length;
  const nextExam = contests
    .map((contest) => contest.dates.find((item) => item.kind === "OBJECTIVE_EXAM")?.date)
    .filter((value): value is Date => Boolean(value))
    .sort((a, b) => a.getTime() - b.getTime())[0];
  const weekMinutes = Math.round(sessions.reduce((sum, item) => sum + item.accumulatedSeconds, 0) / 60);
  const allTopics = contests.flatMap((contest) =>
    contest.trails.flatMap((trail) => trail.subjects.flatMap((subject) => subject.modules.flatMap((mod) => mod.topics))),
  );
  const overall = allTopics.length ? Math.round((allTopics.filter((topic) => topic.status === "COMPLETED").length / allTopics.length) * 100) : 0;

  const hoursByDay = Array.from({ length: 7 }).map((_, index) => {
    const day = new Date(weekAgo);
    day.setDate(weekAgo.getDate() + index);
    const key = day.toISOString().slice(0, 10);
    const minutes = sessions
      .filter((item) => item.startedAt.toISOString().slice(0, 10) === key)
      .reduce((sum, item) => sum + item.accumulatedSeconds, 0);
    return { day: formatDate(day), horas: Math.round((minutes / 3600) * 10) / 10 };
  });

  const doneToday = activities.filter((item) => item.status === "COMPLETED").length;
  const dailyProgress = activities.length ? Math.round((doneToday / activities.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <section id="alertas" className="card p-4">
        <h2 className="font-semibold">Alertas importantes</h2>
        {notifications.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Nenhum alerta pendente no momento.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {notifications.map((item) => (
              <li key={item.id} className={`rounded-lg border p-3 ${item.critical ? "border-danger/40 bg-danger/5" : "border-border"}`}>
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{item.title}</p>
                    <p className="text-sm text-muted">{item.body}</p>
                  </div>
                  <div className="flex gap-2">
                    {item.href && (
                      <Button asChild size="sm" variant="outline">
                        <Link href={item.href}>Abrir</Link>
                      </Button>
                    )}
                    <form action={markNotificationReadAction.bind(null, item.id)}>
                      <Button size="sm" variant="ghost" type="submit">
                        Marcar como lida
                      </Button>
                    </form>
                    <form action={dismissNotificationAction.bind(null, item.id)}>
                      <Button size="sm" variant="ghost" type="submit">
                        Dispensar hoje
                      </Button>
                    </form>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Concursos em preparação", preparing],
          ["Inscrições abertas", openRegs],
          ["Inscrições perto de encerrar", closingSoon],
          ["Aguardando decisão", waiting],
          ["Próxima prova", nextExam ? formatDate(nextExam) : "Sem data"],
          ["Horas estudadas na semana", formatHours(weekMinutes)],
          ["Progresso geral", `${overall}%`],
          ["Revisões pendentes", pendingReviews],
        ].map(([label, value]) => (
          <div key={String(label)} className="card p-4">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-2 text-2xl font-semibold">{value}</p>
          </div>
        ))}
      </section>

      <section className="card p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Estudos de hoje</h2>
          <span className="text-sm text-muted">{dailyProgress}% concluído</span>
        </div>
        <div className="mt-2 h-2 rounded-full bg-background">
          <div className="h-2 rounded-full bg-primary" style={{ width: `${dailyProgress}%` }} />
        </div>
        {activities.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Nenhuma atividade programada para hoje.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {activities.map((activity) => (
              <li key={activity.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border p-3">
                <div>
                  <p className="font-medium">{activity.title}</p>
                  <p className="text-sm text-muted">
                    {activity.topic?.module.subject.trail.contest.name ?? "Revisão"} · {activity.estimatedMinutes} min · {ACTIVITY_STATUS_LABEL[activity.status] ?? activity.status}
                  </p>
                </div>
                <div className="flex gap-2">
                  {activity.topicId && (
                    <Button asChild size="sm">
                      <Link href={`/estudar/${activity.topicId}`}>Começar</Link>
                    </Button>
                  )}
                  <form action={completeActivityAction.bind(null, activity.id)}>
                    <Button size="sm" variant="outline" type="submit">
                      Concluir
                    </Button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-3 font-semibold">Meus concursos</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          {contests.filter((contest) => contest.interestStatus === "INTERESTED").map((contest) => {
            const exam = contest.dates.find((item) => item.kind === "OBJECTIVE_EXAM")?.date;
            const topics = contest.trails.flatMap((trail) => trail.subjects.flatMap((subject) => subject.modules.flatMap((mod) => mod.topics)));
            const percent = topics.length ? Math.round((topics.filter((topic) => topic.status === "COMPLETED").length / topics.length) * 100) : 0;
            return (
              <article key={contest.id} className="card p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{contest.name}</h3>
                    <p className="text-sm text-muted">
                      {contest.agency ?? "Órgão não informado"} · {contest.participation?.position?.name ?? "Cargo não selecionado"}
                    </p>
                  </div>
                  {contest.isDemo && <span className="rounded-full bg-warning/15 px-2 py-1 text-xs">Demonstração</span>}
                </div>
                <p className="mt-2 text-sm text-muted">
                  {contest.examBoard ?? "Banca não informada"} · {formatMoney(decimalToNumber(contest.salaryMin))}
                </p>
                <p className="mt-1 text-sm">
                  Prova: {exam ? `${formatDate(exam)} · ${daysUntil(exam)} dias` : "Data não informada"} · {REGISTRATION_LABEL[contest.registration?.status ?? "WAITING_OPENING"]}
                </p>
                <p className="mt-1 text-sm">Conteúdo concluído: {percent}%</p>
                <Button asChild className="mt-3" size="sm">
                  <Link href={contest.trails[0] ? `/trilhas/${contest.trails[0].id}` : `/concursos/${contest.id}`}>Continuar estudando</Link>
                </Button>
              </article>
            );
          })}
        </div>
      </section>

      <section className="card p-4">
        <h2 className="font-semibold">Desempenho da semana</h2>
        {sessions.length === 0 ? (
          <p className="mt-2 text-sm text-muted">Ainda não há sessões de estudo registradas.</p>
        ) : (
          <HoursChart data={hoursByDay} />
        )}
      </section>

      <p className="text-xs text-muted">Situação de interesse: {INTEREST_LABEL.INTERESTED} e demais estados são controlados separadamente da inscrição.</p>
    </div>
  );
}
