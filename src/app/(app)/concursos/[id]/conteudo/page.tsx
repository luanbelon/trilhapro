import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { ContestTabs, SourcePageLink } from "@/components/contests/contest-tabs";
import { CorrectionForm } from "@/components/contests/correction-form";

export default async function SyllabusPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const contest = await prisma.contest.findFirst({
    where: { id, userId: session.id },
    include: { syllabusItems: { orderBy: { subject: "asc" } }, documents: true },
  });
  if (!contest) notFound();
  return (
    <div className="space-y-4">
      <ContestTabs contestId={contest.id} />
      <h2 className="text-xl font-semibold">Conteúdo programático</h2>
      {contest.syllabusItems.length === 0 && <p className="text-sm text-muted">Nenhum conteúdo programático registrado.</p>}
      {contest.syllabusItems.map((item) => (
        <section key={item.id} className="card p-4">
          <p className="text-sm text-muted">{item.hierarchyPath}</p>
          <p className="mt-1">{item.originalWording}</p>
          <SourcePageLink documentId={contest.documents[0]?.id} page={item.sourcePage} />
          <CorrectionForm
            contestId={contest.id}
            entity="SYLLABUS_ITEM"
            entityId={item.id}
            fields={[
              { value: "subject", label: "Disciplina" },
              { value: "topic", label: "Tópico" },
              { value: "subtopic", label: "Subtópico" },
              { value: "originalWording", label: "Redação original" },
              { value: "legislation", label: "Legislação" },
            ]}
          />
        </section>
      ))}
    </div>
  );
}
