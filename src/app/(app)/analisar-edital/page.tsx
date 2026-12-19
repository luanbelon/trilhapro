import { UploadForm } from "@/components/notices/upload-form";
import { hasGeminiKey, noticeMaxBytes } from "@/lib/env";

export default function AnalyzeNoticePage() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <p className="text-sm text-muted">
        Envie o PDF do edital. O arquivo fica em armazenamento privado, o tipo real é validado e o processamento continua mesmo se você sair da página.
      </p>
      <UploadForm maxMb={Math.round(noticeMaxBytes() / (1024 * 1024))} geminiConfigured={hasGeminiKey()} />
    </div>
  );
}
