import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { ContestTabs } from "@/components/contests/contest-tabs";

export default async function NoticeDocumentPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const contest = await prisma.contest.findFirst({
    where: { id, userId: session.id },
    include: { documents: true },
  });
  if (!contest) notFound();
  const document = contest.documents[0];
  return (
    <div className="space-y-4">
      <ContestTabs contestId={contest.id} />
    <div className="card p-4">
      <h2 className="text-xl font-semibold">Documento original</h2>
      {!document ? (
        <p className="mt-2 text-sm text-muted">Este concurso de demonstração não possui PDF original armazenado.</p>
      ) : (
        <iframe title="Edital original" src={`/api/documents/${document.id}`} className="mt-4 h-[70vh] w-full rounded-lg border border-border" />
      )}
    </div>
    </div>
  );
}
