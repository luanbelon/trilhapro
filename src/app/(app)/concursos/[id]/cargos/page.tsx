import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { decimalToNumber } from "@/lib/utils";
import { ContestTabs } from "@/components/contests/contest-tabs";
import { RolesExplorer } from "@/components/contests/roles-explorer";
import { CorrectionForm } from "@/components/contests/correction-form";

export default async function PositionsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const contest = await prisma.contest.findFirst({
    where: { id, userId: session.id },
    include: { positions: { include: { locations: true } }, documents: true },
  });
  if (!contest) notFound();
  return (
    <div className="space-y-4">
      <ContestTabs contestId={contest.id} />
      <h2 className="text-xl font-semibold">Cargos e salários</h2>
      {contest.positions.length === 0 && <p className="text-sm text-muted">Nenhum cargo registrado.</p>}
      {contest.positions.length > 0 && <RolesExplorer
        documentId={contest.documents[0]?.id}
        roles={contest.positions.map((position) => ({
          id: position.id,
          name: position.name,
          education: position.education,
          area: position.area,
          specialty: position.specialty,
          initialPay: decimalToNumber(position.initialPay),
          maximumPay: decimalToNumber(position.maximumPay),
          immediateVacancies: position.immediateVacancies,
          reserveList: position.reserveList,
          benefits: position.benefits,
          cities: position.locations.map((item) => item.city).filter((item): item is string => Boolean(item)),
          states: position.locations.map((item) => item.state).filter((item): item is string => Boolean(item)),
          sourcePage: position.sourcePage,
        }))}
      />}
      {contest.positions.map((position) => (
        <section key={position.id} className="card p-4">
          <h3 className="font-medium">Corrigir {position.name}</h3>
          <CorrectionForm
            contestId={contest.id}
            entity="POSITION"
            entityId={position.id}
            fields={[
              { value: "name", label: "Nome" },
              { value: "education", label: "Escolaridade" },
              { value: "area", label: "Área" },
              { value: "specialty", label: "Especialidade" },
              { value: "initialPay", label: "Salário inicial" },
              { value: "maximumPay", label: "Remuneração máxima" },
              { value: "immediateVacancies", label: "Vagas imediatas" },
              { value: "reserveList", label: "Cadastro de reserva" },
              { value: "benefits", label: "Benefícios" },
            ]}
          />
        </section>
      ))}
    </div>
  );
}
