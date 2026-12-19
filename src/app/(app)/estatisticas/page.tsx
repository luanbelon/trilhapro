import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { HoursChart } from "@/components/charts/hours-chart";
import { formatDate, formatHours } from "@/lib/format";

export default async function StatsPage() {
  const session = await requireSession();
  const sessions = await prisma.studySession.findMany({ where: { userId: session.id, status: "COMPLETED" } });
  const topics = await prisma.studyTopic.findMany({
    where: { module: { subject: { trail: { userId: session.id } } } },
    include: { module: { include: { subject: true } } },
  });
  const questions = await prisma.questionPerformance.findMany({ where: { userId: session.id } });
  const totalMinutes = Math.round(sessions.reduce((sum, item) => sum + item.accumulatedSeconds, 0) / 60);
  const completed = topics.filter((topic) => topic.status === "COMPLETED").length;
  const solved = questions.reduce((sum, item) => sum + item.solved, 0);
  const correct = questions.reduce((sum, item) => sum + item.correct, 0);

  if (sessions.length === 0 && topics.length === 0) {
    return <div className="card p-6 text-sm text-muted">Ainda não há dados de estudo para calcular estatísticas.</div>;
  }

  const byDay = new Map<string, number>();
  for (const item of sessions) {
    const key = item.startedAt.toISOString().slice(0, 10);
    byDay.set(key, (byDay.get(key) ?? 0) + item.accumulatedSeconds);
  }
  const chart = [...byDay.entries()].slice(-14).map(([day, seconds]) => ({
    day: formatDate(day),
    horas: Math.round((seconds / 3600) * 10) / 10,
  }));

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="card p-4">
          <p className="text-sm text-muted">Horas estudadas</p>
          <p className="text-2xl font-semibold">{formatHours(totalMinutes)}</p>
        </div>
        <div className="card p-4">
          <p className="text-sm text-muted">Tópicos concluídos</p>
          <p className="text-2xl font-semibold">{completed}</p>
        </div>
        <div className="card p-4">
          <p className="text-sm text-muted">Tópicos pendentes</p>
          <p className="text-2xl font-semibold">{topics.length - completed}</p>
        </div>
        <div className="card p-4">
          <p className="text-sm text-muted">Aproveitamento</p>
          <p className="text-2xl font-semibold">{solved ? `${Math.round((correct / solved) * 100)}%` : "Sem questões"}</p>
        </div>
      </div>
      {chart.length > 0 && (
        <div className="card p-4">
          <h2 className="font-semibold">Horas por dia</h2>
          <HoursChart data={chart} />
        </div>
      )}
    </div>
  );
}
