import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";

export async function GET(_: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const { id } = await context.params;
  const job = await prisma.analysisJob.findFirst({ where: { id, userId: session.id } });
  if (!job) return NextResponse.json({ error: "Processamento não encontrado." }, { status: 404 });
  return NextResponse.json(job);
}
