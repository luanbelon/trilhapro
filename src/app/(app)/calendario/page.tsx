import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { daysUntil } from "@/lib/domain/dates";
import { formatDate } from "@/lib/format";

const COLORS: Record<string, string> = {
  REGISTRATION_START: "bg-primary/10 text-primary",
  REGISTRATION_END: "bg-danger/10 text-danger",
  PAYMENT_DEADLINE: "bg-warning/15 text-warning",
  OBJECTIVE_EXAM: "bg-success/10 text-success",
  CUSTOM: "bg-background",
};

type EventItem = {
  id: string;
  contest: string;
  title: string;
  kind: string;
  date: Date;
  time: string | null;
};

export default async function CalendarPage({
  searchParams,
}: {
  searchParams: Promise<{ visao?: string }>;
}) {
  const session = await requireSession();
  const { visao = "lista" } = await searchParams;
  const contests = await prisma.contest.findMany({
    where: { userId: session.id, archivedAt: null },
    include: { dates: true },
  });
  const activities = await prisma.studyActivity.findMany({
    where: { schedule: { userId: session.id }, scheduledDate: { not: null } },
    include: { schedule: { include: { contest: true } } },
    orderBy: { scheduledDate: "asc" },
    take: 80,
  });
  const custom = await prisma.calendarEvent.findMany({ where: { userId: session.id }, orderBy: { date: "asc" } });

  const events: EventItem[] = [
    ...contests.flatMap((contest) =>
      contest.dates
        .filter((item) => item.date)
        .map((item) => ({
          id: item.id,
          contest: contest.name,
          title: item.title,
          kind: item.kind,
          date: item.date as Date,
          time: item.localTime,
        })),
    ),
    ...activities.map((activity) => ({
      id: activity.id,
      contest: activity.schedule?.contest.name ?? "Estudo",
      title: activity.title,
      kind: "CUSTOM",
      date: activity.scheduledDate as Date,
      time: null as string | null,
    })),
    ...custom.map((item) => ({
      id: item.id,
      contest: "Evento pessoal",
      title: item.title,
      kind: item.kind,
      date: item.date,
      time: item.localTime,
    })),
  ].sort((a, b) => a.date.getTime() - b.date.getTime());

  const today = new Date();
  const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
  const monthDays = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const weekStart = new Date(today);
  weekStart.setDate(today.getDate() - today.getDay());

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-sm">
        <Link href="/calendario?visao=mes" className="rounded-full border border-border px-3 py-1">
          Mensal
        </Link>
        <Link href="/calendario?visao=semana" className="rounded-full border border-border px-3 py-1">
          Semanal
        </Link>
        <Link href="/calendario?visao=lista" className="rounded-full border border-border px-3 py-1">
          Lista
        </Link>
      </div>

      {visao === "mes" && (
        <div>
          <h2 className="mb-3 font-semibold">
            {monthStart.toLocaleDateString("pt-BR", { month: "long", year: "numeric" })}
          </h2>
          <div className="mb-2 grid grid-cols-7 gap-2 text-center text-xs text-muted">
            {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: monthStart.getDay() }).map((_, index) => (
              <div key={`empty-${index}`} />
            ))}
            {Array.from({ length: monthDays }).map((_, index) => {
              const day = new Date(monthStart);
              day.setDate(index + 1);
              const dayEvents = events.filter((event) => event.date.toISOString().slice(0, 10) === day.toISOString().slice(0, 10));
              return (
                <div key={day.toISOString()} className="card min-h-24 p-2 text-xs">
                  <p className="font-medium">{index + 1}</p>
                  {dayEvents.slice(0, 3).map((event) => (
                    <p key={event.id} className="truncate text-muted">
                      {event.title}
                    </p>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {visao === "semana" && (
        <div className="grid gap-2 md:grid-cols-7">
          {Array.from({ length: 7 }).map((_, index) => {
            const day = new Date(weekStart);
            day.setDate(weekStart.getDate() + index);
            const dayEvents = events.filter((event) => event.date.toISOString().slice(0, 10) === day.toISOString().slice(0, 10));
            return (
              <div key={day.toISOString()} className="card p-3 text-sm">
                <p className="font-medium">{formatDate(day)}</p>
                {dayEvents.length === 0 ? <p className="text-muted">Sem eventos</p> : dayEvents.map((event) => <p key={event.id}>{event.title}</p>)}
              </div>
            );
          })}
        </div>
      )}

      {(visao === "lista" || !visao) && (
        <div className="card overflow-x-auto p-4">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="text-muted">
                <th className="py-2">Concurso</th>
                <th>Evento</th>
                <th>Data</th>
                <th>Horário</th>
                <th>Dias</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id} className="border-t border-border">
                  <td className="py-2">{event.contest}</td>
                  <td>
                    <span className={`rounded-full px-2 py-1 text-xs ${COLORS[event.kind] ?? "bg-background"}`}>{event.title}</span>
                  </td>
                  <td>{formatDate(event.date)}</td>
                  <td>{event.time ?? "Horário não informado"}</td>
                  <td>{daysUntil(event.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
