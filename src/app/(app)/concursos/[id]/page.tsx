import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { daysUntil } from "@/lib/domain/dates";
import { formatDate, formatMoney } from "@/lib/format";
import { INTEREST_LABEL, PAYMENT_LABEL, REGISTRATION_LABEL } from "@/lib/labels";
import { decimalToNumber } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { ParticipationActions } from "@/components/contests/participation-actions";
import { ContestTabs } from "@/components/contests/contest-tabs";
import { JobProgress } from "@/components/contests/job-progress";
import { CorrectionForm } from "@/components/contests/correction-form";
import { retryAnalysisAction, updateRegistrationAction } from "@/lib/actions/contests";
import { kickPendingJobs } from "@/lib/services/analyze-notice";

function dateInput(value: Date | null | undefined): string {
  return value ? value.toISOString().slice(0, 10) : "";
}

export default async function ContestDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await requireSession();
  const { id } = await params;
  kickPendingJobs(1);
  const contest = await prisma.contest.findFirst({
    where: { id, userId: session.id },
    include: {
      documents: true,
      dates: true,
      registration: true,
      jobs: { orderBy: { createdAt: "desc" }, take: 1 },
      participation: { include: { position: true } },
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
        <p className="rounded-lg bg-warning/10 p-3 text-sm">Ainda não existe uma análise validada para este documento.</p>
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

      {(contest.processingStatus === "FAILED" ||
        contest.processingStatus === "QUEUED" ||
        contest.processingStatus === "PROCESSING" ||
        contest.processingStatus === "CANCELLED") &&
        job && (
          <section className="card p-4">
            <h3 className="font-semibold">Processamento</h3>
            <JobProgress
              jobId={job.id}
              initialStage={job.stage}
              initialStatus={job.status}
              initialMessage={job.errorMessage || job.stageMessage}
            />
            {job.errorMessage && job.status !== "FAILED" && job.status !== "CANCELLED" && (
              <p className="mt-2 text-sm text-danger">{job.errorMessage}</p>
            )}
            {(job.status === "FAILED" || job.status === "CANCELLED") && (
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

      <ContestTabs contestId={contest.id} />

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
            Data da inscrição
            <input name="registrationDate" type="date" defaultValue={dateInput(contest.registration?.registrationDate)} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <label className="text-sm">
            Valor pago
            <input name="amountPaid" type="number" step="0.01" defaultValue={decimalToNumber(contest.registration?.amountPaid) ?? ""} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <label className="text-sm">
            Data do pagamento
            <input name="paymentDate" type="date" defaultValue={dateInput(contest.registration?.paymentDate)} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <label className="text-sm">
            Área do candidato
            <input name="candidateAreaUrl" defaultValue={contest.registration?.candidateAreaUrl ?? ""} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <label className="text-sm">
            Local de prova
            <input name="examLocation" defaultValue={contest.registration?.examLocation ?? ""} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <label className="text-sm">
            Endereço
            <input name="address" defaultValue={contest.registration?.address ?? ""} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <label className="text-sm">
            Sala
            <input name="room" defaultValue={contest.registration?.room ?? ""} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <label className="text-sm md:col-span-2">
            Observações
            <textarea name="notes" defaultValue={contest.registration?.notes ?? ""} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
          </label>
          <Button type="submit">Salvar inscrição</Button>
        </form>
      </section>

      <section className="card p-4">
        <h3 className="font-semibold">Corrigir informação do concurso</h3>
        <p className="text-sm text-muted">O valor original extraído fica registrado separadamente.</p>
        <CorrectionForm
          contestId={contest.id}
          entity="CONTEST"
          entityId={contest.id}
          fields={[
            { value: "name", label: "Nome" },
            { value: "agency", label: "Órgão" },
            { value: "examBoard", label: "Banca" },
            { value: "registrationLink", label: "Link de inscrição" },
            { value: "executiveSummary", label: "Resumo" },
            { value: "officialSite", label: "Site oficial" },
          ]}
        />
      </section>
    </div>
  );
}
