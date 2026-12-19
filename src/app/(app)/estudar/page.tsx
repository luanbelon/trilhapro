import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";

export default async function StudyNowPage() {
  const session = await requireSession();
  const next = await prisma.studyTopic.findFirst({
    where: {
      status: { in: ["NOT_STARTED", "IN_PROGRESS", "NEEDS_REINFORCEMENT"] },
      module: { subject: { trail: { userId: session.id, contest: { archivedAt: null } } } },
    },
    include: { module: { include: { subject: { include: { trail: { include: { contest: true } } } } } } },
    orderBy: { suggestedOrder: "asc" },
  });
  return (
    <div className="card p-6">
      {!next ? (
        <p className="text-sm text-muted">Não há tópico pendente. Gere uma trilha ou conclua as revisões.</p>
      ) : (
        <>
          <p className="text-sm text-muted">{next.module.subject.trail.contest.name}</p>
          <h2 className="mt-1 text-xl font-semibold">{next.title}</h2>
          <p className="mt-2 text-sm">{next.module.subject.name}</p>
          <Link href={`/estudar/${next.id}`} className="mt-4 inline-flex rounded-lg bg-primary px-4 py-2 text-sm text-white">
            Começar agora
          </Link>
        </>
      )}
    </div>
  );
}
