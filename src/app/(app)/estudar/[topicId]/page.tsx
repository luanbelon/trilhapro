import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { StudyTimer } from "@/components/study/timer";
import { completeTopicAction, markReinforcementAction, saveTopicNoteAction } from "@/lib/actions/study";
import { Button } from "@/components/ui/button";
import Link from "next/link";

export default async function StudyTopicPage({ params }: { params: Promise<{ topicId: string }> }) {
  const session = await requireSession();
  const { topicId } = await params;
  const topic = await prisma.studyTopic.findFirst({
    where: { id: topicId, module: { subject: { trail: { userId: session.id } } } },
    include: {
      notesList: true,
      module: { include: { subject: true, topics: { orderBy: { suggestedOrder: "asc" } } } },
    },
  });
  if (!topic) notFound();
  const active = await prisma.studySession.findFirst({
    where: { userId: session.id, topicId, status: { in: ["RUNNING", "PAUSED"] } },
    orderBy: { updatedAt: "desc" },
  });
  const next = topic.module.topics.find((item) => item.suggestedOrder > topic.suggestedOrder);

  return (
    <div className="space-y-4">
      <section className="card p-5">
        <p className="text-sm text-muted">{topic.module.subject.name}</p>
        <h2 className="text-2xl font-semibold">{topic.title}</h2>
        {topic.isPedagogicalSuggestion && <p className="mt-2 text-sm text-warning">Sugestão pedagógica complementar, distinta do texto oficial.</p>}
        <p className="mt-3 text-sm">{topic.learningObjective}</p>
        <p className="mt-2 text-sm">{topic.whatToStudy || topic.originalNoticeText}</p>
        <p className="mt-2 text-sm text-muted">Referência: {topic.noticeReference ?? "não informada"} · estimativa {topic.estimatedMinutes} min</p>
        <div className="mt-4">
          <StudyTimer topicId={topic.id} initialSessionId={active?.id ?? null} initialSeconds={active?.accumulatedSeconds ?? 0} />
        </div>
      </section>
      <section className="card p-4">
        <h3 className="font-semibold">Registrar estudo</h3>
        <form action={completeTopicAction.bind(null, topic.id)} className="mt-3 grid gap-3 md:grid-cols-2">
          <label className="text-sm">Minutos estudados<input name="minutes" type="number" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" /></label>
          <label className="text-sm">Questões resolvidas<input name="solved" type="number" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" /></label>
          <label className="text-sm">Acertos<input name="correct" type="number" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" /></label>
          <label className="text-sm">Erros<input name="wrong" type="number" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" /></label>
          <label className="text-sm">Dificuldade percebida<input name="difficulty" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" /></label>
          <Button type="submit">Concluir tópico</Button>
        </form>
        <form action={markReinforcementAction.bind(null, topic.id)} className="mt-2">
          <Button type="submit" variant="outline">
            Marcar para reforço
          </Button>
        </form>
      </section>
      <section className="card p-4">
        <h3 className="font-semibold">Anotações</h3>
        <form action={saveTopicNoteAction.bind(null, topic.id)} className="mt-3 space-y-2">
          <textarea name="body" className="w-full rounded-lg border border-border bg-background px-3 py-2" rows={4} />
          <input name="link" placeholder="Link pessoal" className="w-full rounded-lg border border-border bg-background px-3 py-2" />
          <Button type="submit" variant="outline">
            Salvar anotação
          </Button>
        </form>
        <ul className="mt-3 space-y-2 text-sm">
          {topic.notesList.map((note) => (
            <li key={note.id}>{note.body}</li>
          ))}
        </ul>
      </section>
      {next && (
        <Link href={`/estudar/${next.id}`} className="text-sm text-primary">
          Próximo tópico: {next.title}
        </Link>
      )}
    </div>
  );
}
