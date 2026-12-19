import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { readPrivatePdf } from "@/lib/storage";

export async function GET(_: Request, context: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  const { id } = await context.params;
  const document = await prisma.noticeDocument.findFirst({ where: { id, userId: session.id } });
  if (!document) return NextResponse.json({ error: "Documento não encontrado." }, { status: 404 });
  const bytes = await readPrivatePdf(document.storageKey, document.storageDriver);
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${document.originalName}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
