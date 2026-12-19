"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { STAGE_LABEL } from "@/lib/labels";

const STATUS_LABEL: Record<string, string> = {
  QUEUED: "Na fila",
  RUNNING: "Em andamento",
  FAILED: "Falhou",
  CANCELLED: "Cancelado",
  COMPLETED: "Concluído",
};

export function JobProgress({
  jobId,
  initialStage,
  initialStatus,
  initialMessage,
}: {
  jobId: string;
  initialStage: string;
  initialStatus: string;
  initialMessage?: string | null;
}) {
  const router = useRouter();
  const [stage, setStage] = useState(initialStage);
  const [status, setStatus] = useState(initialStatus);
  const [message, setMessage] = useState<string | null>(initialMessage ?? null);

  useEffect(() => {
    if (status !== "QUEUED" && status !== "RUNNING") return;
    const timer = setInterval(async () => {
      await fetch("/api/jobs/pump", { method: "POST" });
      const response = await fetch(`/api/jobs/${jobId}`);
      const job = (await response.json()) as { status: string; stage: string; stageMessage?: string; errorMessage?: string };
      setStatus(job.status);
      setStage(job.stage);
      setMessage(job.errorMessage || job.stageMessage || null);
      if (job.status === "COMPLETED" || job.status === "FAILED" || job.status === "CANCELLED") {
        router.refresh();
      }
    }, 1500);
    return () => clearInterval(timer);
  }, [jobId, router, status]);

  const running = status === "QUEUED" || status === "RUNNING";

  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">{STATUS_LABEL[status] || status}</p>
      <p className="text-sm text-muted">{message || STAGE_LABEL[stage] || stage}</p>
      {running && (
        <Button
          type="button"
          variant="outline"
          onClick={async () => {
            await fetch(`/api/jobs/${jobId}/cancel`, { method: "POST" });
            setMessage("Cancelamento solicitado. A etapa atual será interrompida assim que possível.");
            router.refresh();
          }}
        >
          Cancelar processamento
        </Button>
      )}
    </div>
  );
}
