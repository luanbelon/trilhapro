import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";
import { saveSettingsAction } from "@/lib/actions/settings";
import { Button } from "@/components/ui/button";
import { hasGeminiKey, isDemoMode, requestedStorageDriver, storageDriver } from "@/lib/env";
import { decimalToNumber } from "@/lib/utils";

export default async function SettingsPage() {
  const session = await requireSession();
  const settings = await prisma.userSettings.findUnique({ where: { userId: session.id } });
  return (
    <div className="space-y-4">
      <form action={saveSettingsAction} className="card max-w-xl space-y-3 p-5">
        <h2 className="text-xl font-semibold">Configurações</h2>
        <label className="block text-sm">
          Fuso horário
          <input name="timezone" defaultValue={settings?.timezone ?? "America/Sao_Paulo"} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
        </label>
        <label className="block text-sm">
          Horas padrão por dia
          <input name="defaultDailyHours" type="number" step="0.5" defaultValue={decimalToNumber(settings?.defaultDailyHours) ?? 3} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
        </label>
        <label className="block text-sm">
          Duração preferida da sessão
          <input name="preferredSessionMinutes" type="number" defaultValue={settings?.preferredSessionMinutes ?? 50} className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2" />
        </label>
        <Button type="submit">Salvar</Button>
      </form>
      <section className="card max-w-xl p-5 text-sm">
        <h3 className="font-semibold">Ambiente</h3>
        <ul className="mt-2 space-y-1 text-muted">
          <li>Modo demonstração: {isDemoMode() ? "ativo" : "desativado"}</li>
          <li>Gemini: {hasGeminiKey() ? "configurado" : "chave ausente"}</li>
          <li>
            Armazenamento em uso: {storageDriver()}
            {requestedStorageDriver() !== storageDriver()
              ? ` (pedido: ${requestedStorageDriver()}; credenciais ausentes, usando o fallback local)`
              : ""}
          </li>
          <li>Notificações por e-mail, push e WhatsApp estão preparadas na arquitetura e ainda não foram ligadas.</li>
        </ul>
      </section>
    </div>
  );
}
