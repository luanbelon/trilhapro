import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { ContestTabs, SourcePageLink } from "@/components/contests/contest-tabs";
import { CorrectionForm } from "@/components/contests/correction-form";

export default async function ExamStructurePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const contest = await prisma.contest.findFirst({
    where: { id, userId: session.id },
    include: { examStages: { include: { subjects: true } }, documents: true },
  });
  if (!contest) notFound();
  return (
    <div className="space-y-4">
      <ContestTabs contestId={contest.id} />
      <h2 className="text-xl font-semibold">Estrutura das provas</h2>
      {contest.examStages.length === 0 && <p className="text-sm text-muted">Nenhuma estrutura de prova registrada.</p>}
      {contest.examStages.map((stage) => (
        <section key={stage.id} className="card p-4">
          <h3 className="font-semibold">{stage.name}</h3>
          <p className="text-sm text-muted">
            {stage.examType ?? "Tipo não informado"} · {stage.questionCount ?? "?"} questões · {stage.durationMinutes ?? "?"} min
          </p>
          <p className="mt-2 text-sm">Aprovação: {stage.approvalCriteria ?? "não informado"}</p>
          <p className="text-sm">Eliminação: {stage.eliminationCriteria ?? "não informado"}</p>
          <ul className="mt-2 text-sm">
            {stage.subjects.map((subject) => (
              <li key={subject.id}>
                {subject.name}: {subject.questionCount ?? "?"} questões · peso {subject.weight?.toString() ?? "não informado"}
              </li>
            ))}
          </ul>
          <SourcePageLink documentId={contest.documents[0]?.id} page={stage.sourcePage} />
          <CorrectionForm
            contestId={contest.id}
            entity="EXAM_STAGE"
            entityId={stage.id}
            fields={[
              { value: "name", label: "Nome" },
              { value: "examType", label: "Tipo" },
              { value: "questionCount", label: "Questões" },
              { value: "durationMinutes", label: "Duração" },
              { value: "approvalCriteria", label: "Aprovação" },
              { value: "eliminationCriteria", label: "Eliminação" },
            ]}
          />
        </section>
      ))}
    </div>
  );
}
