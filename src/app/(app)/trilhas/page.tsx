import Link from "next/link";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { decimalToNumber } from "@/lib/utils";

export default async function TrailsPage() {
  const session = await requireSession();
  const trails = await prisma.studyTrail.findMany({
    where: { userId: session.id },
    include: { contest: true, position: true, subjects: { include: { modules: { include: { topics: true } } } } },
  });
  return (
    <div className="grid gap-3">
      {trails.length === 0 && <div className="card p-6 text-sm text-muted">Nenhuma trilha gerada. Confirme a participação em um concurso.</div>}
      {trails.map((trail) => {
        const topics = trail.subjects.flatMap((subject) => subject.modules.flatMap((mod) => mod.topics));
        const percent = topics.length ? Math.round((topics.filter((topic) => topic.status === "COMPLETED").length / topics.length) * 100) : 0;
        return (
          <Link key={trail.id} href={`/trilhas/${trail.id}`} className="card block p-4">
            <h2 className="font-semibold">{trail.contest.name}</h2>
            <p className="text-sm text-muted">
              {trail.position.name} · {percent}% · cobertura {decimalToNumber(trail.coveragePercent)}%
            </p>
            {trail.generationSource !== "gemini" && (
              <p className="mt-1 text-xs text-warning">Trilha gerada sem Gemini ({trail.generationSource}).</p>
            )}
          </Link>
        );
      })}
    </div>
  );
}
