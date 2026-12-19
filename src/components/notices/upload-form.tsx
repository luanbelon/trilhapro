"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { formatBytes } from "@/lib/utils";
import { STAGE_LABEL } from "@/lib/labels";

export function UploadForm({ maxMb, geminiConfigured }: { maxMb: number; geminiConfigured: boolean }) {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [jobId, setJobId] = useState<string | null>(null);
  const [stage, setStage] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<{ contestId: string; message: string } | null>(null);

  async function send(reuse = false) {
    if (!file) return;
    setError(null);
    const data = new FormData();
    data.set("file", file);
    if (reuse) data.set("reuse", "true");
    const response = await fetch("/api/notices/upload", { method: "POST", body: data });
    const payload = (await response.json()) as {
      error?: string;
      duplicate?: boolean;
      contestId?: string;
      jobId?: string;
      message?: string;
      reused?: boolean;
    };
    if (!response.ok) {
      setError(payload.error || "Falha no envio.");
      return;
    }
    if (payload.duplicate && payload.contestId) {
      setDuplicate({ contestId: payload.contestId, message: payload.message || "Edital já enviado." });
      return;
    }
    if (payload.reused && payload.contestId) {
      router.push(`/concursos/${payload.contestId}`);
      return;
    }
    if (payload.jobId && payload.contestId) {
      setJobId(payload.jobId);
      poll(payload.jobId, payload.contestId);
    }
  }

  async function poll(id: string, contestId: string) {
    const timer = setInterval(async () => {
      const response = await fetch(`/api/jobs/${id}`);
      const job = (await response.json()) as { status: string; stage: string; errorMessage?: string };
      setStage(STAGE_LABEL[job.stage] || job.stage);
      if (job.status === "COMPLETED") {
        clearInterval(timer);
        router.push(`/concursos/${contestId}`);
      }
      if (job.status === "FAILED" || job.status === "CANCELLED") {
        clearInterval(timer);
        setError(job.errorMessage || "A análise não foi concluída.");
        router.push(`/concursos/${contestId}`);
      }
    }, 1200);
  }

  return (
    <div className="card p-6">
      {!geminiConfigured && (
        <p className="mb-4 rounded-lg bg-warning/10 p-3 text-sm">
          A chave do Gemini não está configurada. O PDF será salvo, mas nenhuma análise simulada será apresentada como real.
        </p>
      )}
      <label
        className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-border bg-background px-4 py-10 text-center"
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          const dropped = event.dataTransfer.files[0];
          if (dropped) setFile(dropped);
        }}
      >
        <span className="font-medium">Arraste o PDF do edital ou selecione o arquivo</span>
        <span className="mt-1 text-sm text-muted">Limite atual: {maxMb} MB</span>
        <input
          type="file"
          accept="application/pdf"
          className="sr-only"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
        />
      </label>
      {file && (
        <div className="mt-4 flex items-center justify-between rounded-lg border border-border p-3 text-sm">
          <span>
            {file.name} · {formatBytes(file.size)}
          </span>
          <Button variant="ghost" size="sm" onClick={() => setFile(null)}>
            Remover
          </Button>
        </div>
      )}
      {duplicate && (
        <div className="mt-4 rounded-lg border border-border p-3 text-sm">
          <p>{duplicate.message}</p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" onClick={() => router.push(`/concursos/${duplicate.contestId}`)}>
              Reutilizar análise
            </Button>
          </div>
        </div>
      )}
      {stage && <p className="mt-4 text-sm">Etapa atual: {stage}</p>}
      {error && <p className="mt-4 text-sm text-danger">{error}</p>}
      <div className="mt-4 flex gap-2">
        <Button disabled={!file || Boolean(jobId)} onClick={() => send(false)}>
          Enviar e analisar
        </Button>
      </div>
    </div>
  );
}
