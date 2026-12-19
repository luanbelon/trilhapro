import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { requestAnalysisCancel } from "@/lib/services/analyze-notice";

export async function POST(_: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const { id } = await context.params;
  const cancelled = await requestAnalysisCancel(id, session.id);
  if (!cancelled) {
    return NextResponse.json({ error: "Não há processamento em andamento para cancelar." }, { status: 400 });
  }
  return NextResponse.json({ ok: true });
}
