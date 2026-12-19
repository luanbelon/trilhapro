import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { daysUntil } from "@/lib/domain/dates";
import { describeDeadline } from "@/lib/domain/dates";
import { formatDate, formatMoney } from "@/lib/format";
import { INTEREST_LABEL, PAYMENT_LABEL, REGISTRATION_LABEL } from "@/lib/labels";
import { decimalToNumber } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ParticipationActions } from "@/components/contests/participation-actions";
import { correctFieldAction, retryAnalysisAction, updateRegistrationAction } from "@/lib/actions/contests";

export default async function ContestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  const contest = await prisma.contest.findFirst({
    where: { id, userId: session.id },
    include: {
      documents: true,
      positions: { include: { locations: true, vacancies: true } },
      dates: { orderBy: { date: "asc" } },
      examStages: { include: { subjects: true } },
      syllabusItems: true,
      attentionPoints: true,
      registration: true,
      jobs: { orderBy: { createdAt: "desc" }, take: 1 },
      participation: { include: { position: true } },
      trails: true,
    },
  });
  if (!contest) notFound();

  const exam = contest.dates.find((item) => item.kind === "OBJECTIVE_EXAM");
  const job = contest.jobs[0];

  return (
    <div className="space-y-6">
      {contest.isDemo && (
        <p className="rounded-lg bg-warning/10 p-3 text-sm">
          Este concurso faz parte do modo demonstração e contém dados fictícios. Não é uma análise real de edital.
        </p>
      )}
      {contest.analysisSource === "pending" && (
        <p className="rounded-lg bg-warning/10 p-3 text-sm">
          Ainda não existe uma análise validada para este documento.
        </p>
      )}

      <section className="card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-2xl font-semibold">{contest.name}</h2>
            <p className="text-sm text-muted">
              {contest.agency ?? "Órgão não informado"} · {contest.examBoard ?? "Banca não informada"}
            </p>
          </div>
          <div className="flex gap-2">
            {contest.documents[0] && (
              <Button asChild variant="outline">
                <a href={`/api/documents/${contest.documents[0].id}`} target="_blank" rel="noreferrer">
                  Ver edital original
                </a>
              </Button>
            )}
            {contest.registrationLink && (
              <Button asChild variant="outline">
                <a href={contest.registrationLink} target="_blank" rel="noreferrer">
                  Página de inscrição
                </a>
              </Button>
            )}
          </div>
        </div>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          <div>
            <dt className="text-muted">Vagas imediatas</dt>
            <dd>{contest.totalImmediateVacancies ?? "Não informado"}</dd>
          </div>
          <div>
            <dt className="text-muted">Remuneração</dt>
            <dd>
              {formatMoney(decimalToNumber(contest.salaryMin))} a {formatMoney(decimalToNumber(contest.salaryMax))}
            </dd>
          </div>
          <div>
            <dt className="text-muted">Escolaridade</dt>
            <dd>{contest.educationSummary ?? "Não informado"}</dd>
          </div>
          <div>
            <dt className="text-muted">Inscrição</dt>
            <dd>{REGISTRATION_LABEL[contest.registration?.status ?? "WAITING_OPENING"]}</dd>
          </div>
          <div>
            <dt className="text-muted">Prova</dt>
            <dd>{exam?.date ? `${formatDate(exam.date)} · ${daysUntil(exam.date)} dias` : "Não informado"}</dd>
          </div>
          <div>
            <dt className="text-muted">Interesse</dt>
            <dd>{INTEREST_LABEL[contest.interestStatus]}</dd>
          </div>
        </dl>
        {contest.executiveSummary && <p className="mt-4 text-sm">{contest.executiveSummary}</p>}
      </section>

      {(contest.processingStatus === "FAILED" || contest.processingStatus === "QUEUED" || contest.processingStatus === "PROCESSING") && (
        <section className="card p-4">
          <h3 className="font-semibold">Processamento</h3>
          <p className="mt-1 text-sm text-muted">{job?.stageMessage || contest.processingStatus}</p>
          {job?.errorMessage && <p className="mt-2 text-sm text-danger">{job.errorMessage}</p>}
          {contest.processingStatus === "FAILED" && (
            <form action={retryAnalysisAction.bind(null, contest.id)} className="mt-3">
              <Button type="submit">Tentar novamente</Button>
            </form>
          )}
        </section>
      )}

      {contest.processingStatus === "COMPLETED" && contest.interestStatus !== "NOT_INTERESTED" && (
        <section className="card p-4">
          <h3 className="font-semibold">Deseja participar?</h3>
          <p className="mt-1 mb-3 text-sm text-muted">A trilha só é gerada depois da confirmação e da escolha do cargo.</p>
          <ParticipationActions contestId={contest.id} />
        </section>
      )}

      <nav className="flex flex-wrap gap-2 text-sm">
        <Link className="rounded-full border border-border px-3 py-1" href={`/concursos/${contest.id}`}>
          Visão geral
        </Link>
        <Link className="rounded-full border border-border px-3 py-1" href={`/concursos/${contest.id}/cargos`}>
          Cargos e salários
        </Link>
        <Link className="rounded-full border border-border px-3 py-1" href={`/concursos/${contest.id}/datas`}>
          Datas importantes
        </Link>
        <Link className="rounded-full border border-border px-3 py-1" href={`/concursos/${contest.id}/edital`}>
          Documento original
        </Link>
      </nav>

      <section className="card p-4">
        <h3 className="font-semibold">Cargos</h3>
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {contest.positions.map((position) => (
            <article key={position.id} className="rounded-lg border border-border p-3">
              <h4 className="font-medium">{position.name}</h4>
              <p className="text-sm text-muted">
                {position.education ?? "Escolaridade não informada"} · {formatMoney(decimalToNumber(position.initialPay))}
              </p>
              <p className="text-sm">
                Vagas imediatas: {position.immediateVacancies ?? "não informado"} · Cadastro de reserva: {position.reserveList ?? "não informado"}
              </p>
            </article>
          ))}
          {contest.positions.length === 0 && <p className="text-sm text-muted">Nenhum cargo extraído ainda.</p>}
        </div>
      </section>

      <section className="card p-4">
        <h3 className="font-semibold">Datas importantes</h3>
        <ul className="mt-3 space-y-2 text-sm">
          {contest.dates.map((item) => (
            <li key={item.id} className="flex justify-between gap-3 border-b border-border py-2">
              <span>
                {item.title}
                {item.certainty === "EXPECTED" ? " · prevista" : ""}
              </span>
              <span className="text-muted">
                {formatDate(item.date)} · {describeDeadline({
                  date: item.date ?? new Date(),
                  localTime: item.localTime,
                  timeInformed: item.timeInformed,
                  timezone: item.timezone,
                  timezoneAssumed: item.timezoneAssumed,
                })}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="card p-4">
        <h3 className="font-semibold">Estrutura das provas</h3>
        {contest.examStages.map((stage) => (
          <div key={stage.id} className="mt-3">
            <p className="font-medium">{stage.name}</p>
            <p className="text-sm text-muted">
              {stage.questionCount ?? "?"} questões · {stage.durationMinutes ?? "?"} min
            </p>
          </div>
        ))}
      </section>

      <section className="card p-4">
        <h3 className="font-semibold">Conteúdo programático</h3>
        <ul className="mt-3 space-y-1 text-sm">
          {contest.syllabusItems.map((item) => (
            <li key={item.id}>
              {item.hierarchyPath}: {item.originalWording}
            </li>
          ))}
        </ul>
      </section>

      <section className="card p-4">
        <h3 className="font-semibold">Pontos de atenção</h3>
        <ul className="mt-3 space-y-2 text-sm">
          {contest.attentionPoints.map((point) => (
            <li key={point.id}>
              <strong>{point.title}.</strong> {point.description}
            </li>
          ))}
          {contest.attentionPoints.length === 0 && <li className="text-muted">Nenhum ponto de atenção registrado.</li>}
        </ul>
      </section>

      <section className="card p-4">
        <h3 className="font-semibold">Controle de inscrição</h3>
        <p className="text-sm text-muted">Interesse em participar não significa inscrição realizada.</p>
        <form action={updateRegistrationAction.bind(null, contest.id)} className="mt-3 grid gap-3 md:grid-cols-2">
          <label className="text-sm">
            Situação da inscrição
            <select name="status" defaultValue={contest.registration?.status ?? "WAITING_OPENING"} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2">
              {Object.entries(REGISTRATION_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Pagamento
            <select name="paymentStatus" defaultValue={contest.registration?.paymentStatus ?? "NOT_APPLICABLE"} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2">
              {Object.entries(PAYMENT_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm">
            Número de inscrição
            <input name="registrationNumber" defaultValue={contest.registration?.registrationNumber ?? ""} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <label className="text-sm">
            Valor pago
            <input name="amountPaid" type="number" step="0.01" defaultValue={decimalToNumber(contest.registration?.amountPaid) ?? ""} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <Button type="submit">Salvar inscrição</Button>
        </form>
      </section>

      <section className="card p-4">
        <h3 className="font-semibold">Corrigir informação extraída</h3>
        <form action={correctFieldAction.bind(null, contest.id)} className="mt-3 flex flex-wrap gap-2">
          <select name="field" className="rounded-lg border border-border bg-background px-3 py-2 text-sm">
            <option value="name">Nome</option>
            <option value="agency">Órgão</option>
            <option value="examBoard">Banca</option>
            <option value="registrationLink">Link de inscrição</option>
            <option value="executiveSummary">Resumo</option>
          </select>
          <input name="value" className="min-w-60 flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          <Button type="submit" variant="outline">
            Salvar correção
          </Button>
        </form>
      </section>
    </div>
  );
}
