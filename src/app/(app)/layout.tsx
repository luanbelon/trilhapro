import { redirect } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { getSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db";
import { hasGeminiKey, isDemoMode } from "@/lib/env";
import { refreshUserAlerts } from "@/lib/services/alerts";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  await refreshUserAlerts(session.id);
  const notificationCount = await prisma.notification.count({
    where: {
      userId: session.id,
      readAt: null,
      OR: [{ dismissedUntil: null }, { dismissedUntil: { lt: new Date() } }],
    },
  });

  return (
    <AppShell
      userName={session.name}
      notificationCount={notificationCount}
      demoMode={isDemoMode()}
      geminiConfigured={hasGeminiKey()}
    >
      <div className="pb-16 md:pb-0">{children}</div>
    </AppShell>
  );
}
