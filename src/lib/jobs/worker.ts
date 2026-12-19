import { resumePendingJobs } from "@/lib/services/analyze-notice";

const globalWorker = globalThis as unknown as { trilhaWorkerStarted?: boolean };

export function startJobWorker() {
  if (globalWorker.trilhaWorkerStarted) return;
  globalWorker.trilhaWorkerStarted = true;
  const tick = () => {
    void resumePendingJobs().catch((error) => {
      console.error("Falha ao retomar processamento de editais.", error instanceof Error ? error.message : error);
    });
  };
  tick();
  setInterval(tick, 8000);
}
