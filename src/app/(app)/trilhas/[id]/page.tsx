import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { daysUntil } from "@/lib/domain/dates";
import { decimalToNumber } from "@/lib/utils";
import { PRIORITY_LABEL, TOPIC_STATUS_LABEL } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { VerticalizedTable } from "@/components/trails/verticalized-table";
import { recalculateScheduleAction } from "@/lib/actions/study";

export default async function TrailDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const trail = await prisma.studyTrail.findFirst({
    where: { id, userId: session.id },
    include: {
      contest: { include: { dates: true } },
      position: true,
      subjects: {
        include: {
          modules: {
            include: { topics: { orderBy: [{ suggestedOrder: "asc" }, { createdAt: "asc" }, { id: "asc" }] } },
            orderBy: { sortOrder: "asc" },
          },
        },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  if (!trail) notFound();
  const exam = trail.contest.dates.find((item) => item.kind === "OBJECTIVE_EXAM")?.date;
  const topics = trail.subjects.flatMap((subject) => subject.modules.flatMap((mod) => mod.topics));
  const completed = topics.filter((topic) => topic.status === "COMPLETED").length;
  const percent = topics.length ? Math.round((completed / topics.length) * 100) : 0;
  const remaining = topics.filter((topic) => topic.status !== "COMPLETED").reduce((sum, topic) => sum + topic.estimatedMinutes, 0);

  return (
    <div className="space-y-6">
      <section className="card p-5">
        <h2 className="text-xl font-semibold">{trail.contest.name}</h2>
        <p className="text-sm text-muted">{trail.position.name}</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <p>Dias até a prova: {exam ? daysUntil(exam) : "sem data"}</p>
          <p>Progresso: {percent}%</p>
          <p>Horas restantes estimadas: {(remaining / 60).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</p>
          <p>Cobertura do edital: {decimalToNumber(trail.coveragePercent)}%</p>
        </div>
        {trail.generationSource !== "gemini" && (
          <p className="mt-3 text-sm text-warning">Esta trilha não foi gerada pelo Gemini. Fonte: {trail.generationSource}.</p>
        )}
        <div className="mt-3 flex gap-2">
          <Button asChild>
            <Link href="/estudar">Continuar estudando</Link>
          </Button>
          <form action={recalculateScheduleAction.bind(null, trail.id)}>
            <Button type="submit" variant="outline">
              Recalcular cronograma
            </Button>
          </form>
        </div>
      </section>

      <section>
        <h3 className="mb-3 font-semibold">Por disciplina</h3>
        <div className="grid gap-3 md:grid-cols-2">
          {trail.subjects.map((subject) => {
            const subjectTopics = subject.modules.flatMap((mod) => mod.topics);
            const done = subjectTopics.filter((topic) => topic.status === "COMPLETED").length;
            const subjectPercent = subjectTopics.length ? Math.round((done / subjectTopics.length) * 100) : 0;
            return (
              <Link key={subject.id} href={`/trilhas/${trail.id}/disciplina/${subject.id}`} className="card p-4">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium">{subject.name}</h4>
                  <span className="text-sm">{subjectPercent}%</span>
                </div>
                <p className="text-sm text-muted">
                  {subjectTopics.length} {subjectTopics.length === 1 ? "tópico" : "tópicos"} · prioridade {PRIORITY_LABEL[subject.priority]}
                </p>
              </Link>
            );
          })}
        </div>
      </section>

      <section className="card p-4">
        <h3 className="font-semibold">Trilha visual</h3>
        <ol className="mt-4 space-y-3">
          {topics.map((topic, index) => (
            <li key={topic.id} className="flex gap-3">
              <div className="flex flex-col items-center">
                <span className={`h-3 w-3 rounded-full ${topic.status === "COMPLETED" ? "bg-success" : topic.status === "IN_PROGRESS" ? "bg-primary" : "bg-border"}`} />
                {index < topics.length - 1 && <span className="w-px flex-1 bg-border" />}
              </div>
              <Link href={`/estudar/${topic.id}`} className="pb-3">
                <p className="font-medium">{topic.title}</p>
                <p className="text-sm text-muted">
                  {TOPIC_STATUS_LABEL[topic.status]}
                  {topic.isPedagogicalSuggestion ? " · sugestão pedagógica" : " · conteúdo oficial"}
                </p>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="card p-4">
        <h3 className="mb-3 font-semibold">Edital verticalizado</h3>
        <VerticalizedTable
          rows={trail.subjects.flatMap((subject) =>
            subject.modules.flatMap((mod) =>
              mod.topics.map((topic) => ({
                id: topic.id,
                subject: subject.name,
                title: topic.title,
                priority: PRIORITY_LABEL[topic.priority],
                theoryDone: topic.theoryDone,
                questionsDone: topic.questionsDone,
                review24hDone: topic.review24hDone,
                review7dDone: topic.review7dDone,
                review30dDone: topic.review30dDone,
                masteryPercent: topic.masteryPercent,
                notes: topic.notes ?? "",
                status: topic.status,
              })),
            ),
          )}
        />
      </section>
    </div>
  );
}
