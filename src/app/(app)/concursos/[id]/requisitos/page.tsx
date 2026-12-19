import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { ContestTabs, SourcePageLink } from "@/components/contests/contest-tabs";
import { CorrectionForm } from "@/components/contests/correction-form";

export default async function RequirementsPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const contest = await prisma.contest.findFirst({
    where: { id, userId: session.id },
    include: { positions: true, documents: true },
  });
  if (!contest) notFound();
  return (
    <div className="space-y-4">
      <ContestTabs contestId={contest.id} />
      <h2 className="text-xl font-semibold">Requisitos</h2>
      {contest.positions.length === 0 && <p className="text-sm text-muted">Nenhum requisito registrado.</p>}
      {contest.positions.map((position) => (
        <section key={position.id} className="card p-4">
          <h3 className="font-semibold">{position.name}</h3>
          <ul className="mt-2 space-y-1 text-sm">
            <li>Escolaridade: {position.education ?? "não informado"}</li>
            <li>Formação exigida: {position.requiredTraining ?? "não informado"}</li>
            <li>Requisitos adicionais: {position.additionalRequirements ?? "não informado"}</li>
            <li>Experiência: {position.requiredExperience ?? "não informado"}</li>
            <li>Conselho profissional: {position.professionalCouncil ?? "não informado"}</li>
            <li>Jornada: {position.workHours ?? "não informado"}</li>
          </ul>
          <SourcePageLink documentId={contest.documents[0]?.id} page={position.sourcePage} />
          <CorrectionForm
            contestId={contest.id}
            entity="POSITION"
            entityId={position.id}
            fields={[
              { value: "requiredTraining", label: "Formação exigida" },
              { value: "additionalRequirements", label: "Requisitos adicionais" },
              { value: "education", label: "Escolaridade" },
            ]}
          />
        </section>
      ))}
    </div>
  );
}
