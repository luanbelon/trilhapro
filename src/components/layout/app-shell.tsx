"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell,
  BookOpen,
  CalendarDays,
  ChartNoAxesCombined,
  ChevronLeft,
  FileSearch,
  GraduationCap,
  LayoutDashboard,
  Library,
  Menu,
  Moon,
  Plus,
  Settings,
  Sun,
  Archive,
  ClipboardList,
} from "lucide-react";
import { useTheme } from "next-themes";
import { NAV_ITEMS } from "@/components/layout/nav";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { logoutAction } from "@/lib/actions/auth";
import { JobPump } from "@/components/jobs/job-pump";

const ICONS = {
  "/dashboard": LayoutDashboard,
  "/concursos": Library,
  "/analisar-edital": FileSearch,
  "/trilhas": GraduationCap,
  "/estudar": BookOpen,
  "/calendario": CalendarDays,
  "/revisoes": ClipboardList,
  "/estatisticas": ChartNoAxesCombined,
  "/arquivados": Archive,
  "/configuracoes": Settings,
} as const;

export function AppShell({
  children,
  userName,
  notificationCount,
  demoMode,
  geminiConfigured,
}: {
  children: React.ReactNode;
  userName: string;
  notificationCount: number;
  demoMode: boolean;
  geminiConfigured: boolean;
}) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { theme, setTheme } = useTheme();
  const current = NAV_ITEMS.find((item) => pathname.startsWith(item.href));

  return (
    <div className="min-h-screen bg-background text-foreground">
      <JobPump />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden border-r border-border bg-surface md:flex md:flex-col",
          collapsed ? "w-20" : "w-64",
        )}
      >
        <div className="flex h-16 items-center justify-between px-4">
          {!collapsed && <span className="text-lg font-semibold tracking-tight">TrilhaPro</span>}
          <button aria-label="Recolher menu" onClick={() => setCollapsed((value) => !value)} className="rounded-md p-2 hover:bg-background">
            <ChevronLeft className={cn("h-4 w-4 transition", collapsed && "rotate-180")} />
          </button>
        </div>
        <nav className="flex-1 space-y-1 px-2">
          {NAV_ITEMS.map((item) => {
            const Icon = ICONS[item.href];
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm",
                  active ? "bg-primary/10 text-primary" : "text-muted hover:bg-background hover:text-foreground",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && item.label}
              </Link>
            );
          })}
        </nav>
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 md:hidden" onClick={() => setMobileOpen(false)}>
          <div className="h-full w-72 bg-surface p-4" onClick={(event) => event.stopPropagation()}>
            <p className="mb-4 text-lg font-semibold">TrilhaPro</p>
            <nav className="space-y-1">
              {NAV_ITEMS.map((item) => (
                <Link key={item.href} href={item.href} className="block rounded-lg px-3 py-2 text-sm" onClick={() => setMobileOpen(false)}>
                  {item.label}
                </Link>
              ))}
            </nav>
          </div>
        </div>
      )}

      <div className={cn("md:pl-64", collapsed && "md:pl-20")}>
        {demoMode && (
          <div className="border-b border-warning/30 bg-warning/10 px-4 py-2 text-sm text-foreground">
            Modo demonstração local ativo. Os concursos marcados como demonstração são fictícios.
            {!geminiConfigured && " A análise real por Gemini está indisponível porque a chave não foi configurada."}
          </div>
        )}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-surface/90 px-4 backdrop-blur">
          <div className="flex items-center gap-3">
            <button className="rounded-md p-2 md:hidden" aria-label="Abrir menu" onClick={() => setMobileOpen(true)}>
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="text-base font-semibold">{current?.label ?? "TrilhaPro"}</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button asChild size="sm">
              <Link href="/analisar-edital">
                <Plus className="h-4 w-4" />
                Adicionar concurso
              </Link>
            </Button>
            <Link href="/dashboard#alertas" className="relative rounded-md p-2 hover:bg-background" aria-label="Notificações">
              <Bell className="h-4 w-4" />
              {notificationCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 rounded-full bg-danger px-1.5 text-[10px] text-white">{notificationCount}</span>
              )}
            </Link>
            <button
              className="rounded-md p-2 hover:bg-background"
              aria-label="Alternar tema"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
            >
              <Sun className="hidden h-4 w-4 dark:block" />
              <Moon className="h-4 w-4 dark:hidden" />
            </button>
            <form action={logoutAction}>
              <button className="rounded-full bg-primary/10 px-3 py-1 text-xs font-medium text-primary">{userName}</button>
            </form>
          </div>
        </header>
        <main className="p-4 md:p-6">{children}</main>
        <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-surface p-2 md:hidden">
          {NAV_ITEMS.slice(0, 5).map((item) => (
            <Link key={item.href} href={item.href} className="text-center text-[11px] text-muted">
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
