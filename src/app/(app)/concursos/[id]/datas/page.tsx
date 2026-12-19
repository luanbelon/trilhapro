import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { describeDeadline, daysUntil } from "@/lib/domain/dates";
import { formatDate } from "@/lib/format";
import { ContestTabs, SourcePageLink } from "@/components/contests/contest-tabs";
import { CorrectionForm } from "@/components/contests/correction-form";

export default async function DatesPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const contest = await prisma.contest.findFirst({
    where: { id, userId: session.id },
    include: { dates: { orderBy: { date: "asc" } }, documents: true },
  });
  if (!contest) notFound();
  return (
    <div className="space-y-4">
      <ContestTabs contestId={contest.id} />
      <div className="card overflow-x-auto p-4">
        <h2 className="mb-3 text-xl font-semibold">Datas importantes</h2>
        {contest.dates.length === 0 && <p className="text-sm text-muted">Nenhuma data registrada.</p>}
        {contest.dates.length > 0 && <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-muted">
              <th className="py-2">Evento</th>
              <th>Data</th>
              <th>Horário</th>
              <th>Dias</th>
              <th>Origem</th>
            </tr>
          </thead>
          <tbody>
            {contest.dates.map((item) => (
              <tr key={item.id} className="border-t border-border">
                <td className="py-2">{item.title}</td>
                <td>{formatDate(item.date)}</td>
                <td>
                  {describeDeadline({
                    date: item.date ?? new Date(),
                    localTime: item.localTime,
                    timeInformed: item.timeInformed,
                    timezone: item.timezone,
                    timezoneAssumed: item.timezoneAssumed,
                  })}
                </td>
                <td>{item.date ? daysUntil(item.date) : "—"}</td>
                <td>
                  <SourcePageLink documentId={contest.documents[0]?.id} page={item.sourcePage} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>}
      </div>
      {contest.dates.map((item) => (
        <section key={item.id} className="card p-4">
          <h3 className="font-medium">Corrigir {item.title}</h3>
          <CorrectionForm
            contestId={contest.id}
            entity="IMPORTANT_DATE"
            entityId={item.id}
            fields={[
              { value: "title", label: "Título" },
              { value: "date", label: "Data (AAAA-MM-DD)" },
              { value: "localTime", label: "Horário" },
              { value: "certainty", label: "Certeza" },
            ]}
          />
        </section>
      ))}
    </div>
  );
}
