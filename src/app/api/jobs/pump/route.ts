import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth/session";
import { kickPendingJobs } from "@/lib/services/analyze-notice";

export async function POST() {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  kickPendingJobs(1);
  return NextResponse.json({ accepted: true });
}
