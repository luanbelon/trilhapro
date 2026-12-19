import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { saveTrailConfigAction } from "@/lib/actions/contests";
import { KNOWLEDGE_LABEL } from "@/lib/labels";
import { Button } from "@/components/ui/button";
import { hasGeminiKey } from "@/lib/env";

const WEEKDAYS = [
  [1, "Segunda"],
  [2, "Terça"],
  [3, "Quarta"],
  [4, "Quinta"],
  [5, "Sexta"],
  [6, "Sábado"],
  [0, "Domingo"],
] as const;

export default async function ConfigureTrailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const contest = await prisma.contest.findFirst({
    where: { id, userId: session.id },
    include: { positions: true, syllabusItems: true, participation: true, availability: true },
  });
  if (!contest) notFound();
  const subjects = [...new Set(contest.syllabusItems.map((item) => item.subject))];

  return (
    <form action={saveTrailConfigAction.bind(null, contest.id)} className="card mx-auto max-w-3xl space-y-4 p-5">
      <h2 className="text-xl font-semibold">Configurar trilha</h2>
      {!hasGeminiKey() && (
        <p className="rounded-lg bg-warning/10 p-3 text-sm">
          Sem chave do Gemini, a trilha será montada localmente a partir do conteúdo programático já persistido. Isso não é uma geração por IA.
        </p>
      )}
      <label className="block text-sm">
        Cargo
        <select name="positionId" required defaultValue={contest.participation?.positionId ?? ""} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2">
          <option value="">Selecione</option>
          {contest.positions.map((position) => (
            <option key={position.id} value={position.id}>
              {position.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-sm">
        Área
        <input name="area" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
      </label>
      <label className="block text-sm">
        Especialidade
        <input name="specialty" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
      </label>
      <label className="block text-sm">
        Localidade
        <input name="location" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
      </label>
      <label className="block text-sm">
        Horas por dia
        <input name="hoursPerDay" type="number" step="0.5" defaultValue={3} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
      </label>
      <fieldset className="text-sm">
        <legend>Dias disponíveis</legend>
        <div className="mt-2 flex flex-wrap gap-3">
          {WEEKDAYS.map(([value, label]) => (
            <label key={value} className="flex items-center gap-2">
              <input type="checkbox" name="weekdays" value={value} defaultChecked={value >= 1 && value <= 5} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="block text-sm">
        Duração preferida da sessão (min)
        <input name="preferredSessionMinutes" type="number" defaultValue={50} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="studyOnWeekends" />
        Estudar nos fins de semana
      </label>
      <div className="space-y-2">
        <p className="text-sm font-medium">Nível de conhecimento por disciplina</p>
        {subjects.map((subject) => (
          <label key={subject} className="block text-sm">
            {subject}
            <select name={`knowledge:${subject}`} defaultValue="BASIC" className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2">
              {Object.entries(KNOWLEDGE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <label className="block text-sm">
        Minutos reservados para revisão
        <input name="reserveReviewMinutes" type="number" defaultValue={30} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
      </label>
      <label className="block text-sm">
        Minutos reservados para questões
        <input name="reserveQuestionMinutes" type="number" defaultValue={40} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="requirementsConfirmed" required />
        Confirmo que revisei os requisitos do cargo
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="trailConfirmed" required />
        Confirmo a geração da trilha personalizada
      </label>
      <Button type="submit">Gerar trilha de estudos</Button>
    </form>
  );
}
