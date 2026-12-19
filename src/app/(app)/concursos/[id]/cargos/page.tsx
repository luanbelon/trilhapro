import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { formatMoney } from "@/lib/format";
import { decimalToNumber } from "@/lib/utils";

export default async function PositionsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const contest = await prisma.contest.findFirst({
    where: { id, userId: session.id },
    include: { positions: { include: { locations: true, vacancies: true } } },
  });
  if (!contest) notFound();
  return (
    <div className="space-y-4">
      <h2 className="text-xl font-semibold">Cargos e salários</h2>
      <p className="text-sm text-muted">Compare remuneração, vagas e requisitos. Cadastro de reserva não é tratado como vaga imediata.</p>
      <div className="grid gap-3">
        {contest.positions.map((position) => (
          <article key={position.id} className="card p-4">
            <h3 className="font-semibold">{position.name}</h3>
            <p className="text-sm text-muted">
              {position.area ?? "Área não informada"} · {position.education ?? "Escolaridade não informada"}
            </p>
            <p className="mt-2 text-sm">Salário inicial: {formatMoney(decimalToNumber(position.initialPay))}</p>
            <p className="text-sm">Remuneração máxima: {formatMoney(decimalToNumber(position.maximumPay))}</p>
            <p className="text-sm">Benefícios: {position.benefits ?? "Não informado"}</p>
            <p className="text-sm">
              Vagas imediatas: {position.immediateVacancies ?? "não informado"} · Ampla concorrência: {position.broadCompetitionVacancies ?? "não informado"} · Reserva: {position.reserveList ?? "não informado"}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
