"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireSession } from "@/lib/auth/session";

export async function saveSettingsAction(formData: FormData) {
  const session = await requireSession();
  await prisma.userSettings.upsert({
    where: { userId: session.id },
    update: {
      timezone: String(formData.get("timezone") || "America/Sao_Paulo"),
      defaultDailyHours: Number(formData.get("defaultDailyHours") || 3),
      preferredSessionMinutes: Number(formData.get("preferredSessionMinutes") || 50),
    },
    create: {
      userId: session.id,
      timezone: String(formData.get("timezone") || "America/Sao_Paulo"),
      defaultDailyHours: Number(formData.get("defaultDailyHours") || 3),
      preferredSessionMinutes: Number(formData.get("preferredSessionMinutes") || 50),
      alertLeadTimes: {},
    },
  });
  revalidatePath("/configuracoes");
}
