import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { describeDeadline, daysUntil } from "@/lib/domain/dates";
import { formatDate } from "@/lib/format";

export default async function DatesPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const contest = await prisma.contest.findFirst({
    where: { id, userId: session.id },
    include: { dates: { orderBy: { date: "asc" } } },
  });
  if (!contest) notFound();
  return (
    <div className="card overflow-x-auto p-4">
      <h2 className="mb-3 text-xl font-semibold">Datas importantes</h2>
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="text-muted">
            <th className="py-2">Evento</th>
            <th>Data</th>
            <th>Horário</th>
            <th>Dias</th>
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
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
