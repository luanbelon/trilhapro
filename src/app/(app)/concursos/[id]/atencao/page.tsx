import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { ContestTabs, SourcePageLink } from "@/components/contests/contest-tabs";

export default async function AttentionPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const contest = await prisma.contest.findFirst({
    where: { id, userId: session.id },
    include: { attentionPoints: true, documents: true },
  });
  if (!contest) notFound();
  return (
    <div className="space-y-4">
      <ContestTabs contestId={contest.id} />
      <h2 className="text-xl font-semibold">Pontos de atenção</h2>
      {contest.attentionPoints.length === 0 && <p className="text-sm text-muted">Nenhum ponto de atenção registrado.</p>}
      {contest.attentionPoints.map((point) => (
        <section key={point.id} className="card p-4">
          <h3 className="font-semibold">{point.title}</h3>
          <p className="mt-1 text-sm">{point.description}</p>
          <SourcePageLink documentId={contest.documents[0]?.id} page={point.sourcePage} />
        </section>
      ))}
    </div>
  );
}
