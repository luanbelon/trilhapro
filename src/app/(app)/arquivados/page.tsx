import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { restoreContestAction } from "@/lib/actions/contests";
import { Button } from "@/components/ui/button";

export default async function ArchivedPage() {
  const session = await requireSession();
  const contests = await prisma.contest.findMany({
    where: { userId: session.id, archivedAt: { not: null } },
    orderBy: { archivedAt: "desc" },
  });
  return (
    <div className="grid gap-3">
      {contests.length === 0 && <div className="card p-6 text-sm text-muted">Nenhum concurso arquivado.</div>}
      {contests.map((contest) => (
        <article key={contest.id} className="card flex items-center justify-between p-4">
          <div>
            <h2 className="font-semibold">{contest.name}</h2>
            <p className="text-sm text-muted">O PDF original permanece salvo. Restaurar não exige novo envio.</p>
          </div>
          <form action={restoreContestAction.bind(null, contest.id)}>
            <Button type="submit" variant="outline">
              Restaurar
            </Button>
          </form>
        </article>
      ))}
    </div>
  );
}
