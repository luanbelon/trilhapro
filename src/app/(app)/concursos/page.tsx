import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { INTEREST_LABEL } from "@/lib/labels";
import { Button } from "@/components/ui/button";

export default async function ContestsPage() {
  const session = await requireSession();
  const contests = await prisma.contest.findMany({
    where: { userId: session.id, archivedAt: null },
    include: { participation: { include: { position: true } }, registration: true },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted">Acompanhe vários concursos ao mesmo tempo. Cada um tem trilha e prazos próprios.</p>
        <Button asChild>
          <Link href="/analisar-edital">Analisar edital</Link>
        </Button>
      </div>
      {contests.length === 0 ? (
        <div className="card p-6 text-sm text-muted">Nenhum concurso ativo. Envie um edital para começar.</div>
      ) : (
        <div className="grid gap-3">
          {contests.map((contest) => (
            <Link key={contest.id} href={`/concursos/${contest.id}`} className="card block p-4 hover:border-primary/40">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold">{contest.name}</h2>
                  <p className="text-sm text-muted">
                    {contest.agency ?? "Órgão não informado"} · {INTEREST_LABEL[contest.interestStatus]}
                  </p>
                </div>
                {contest.isDemo && <span className="rounded-full bg-warning/15 px-2 py-1 text-xs">Demonstração</span>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
