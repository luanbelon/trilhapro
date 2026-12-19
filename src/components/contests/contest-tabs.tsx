import Link from "next/link";

const TABS = [
  { href: "", label: "Visão geral" },
  { href: "/cargos", label: "Cargos e salários" },
  { href: "/datas", label: "Datas importantes" },
  { href: "/estrutura", label: "Estrutura das provas" },
  { href: "/conteudo", label: "Conteúdo programático" },
  { href: "/requisitos", label: "Requisitos" },
  { href: "/atencao", label: "Pontos de atenção" },
  { href: "/edital", label: "Documento original" },
] as const;

export function ContestTabs({ contestId }: { contestId: string }) {
  return (
    <nav className="flex flex-wrap gap-2 text-sm">
      {TABS.map((tab) => (
        <Link key={tab.label} className="rounded-full border border-border px-3 py-1" href={`/concursos/${contestId}${tab.href}`}>
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}

export function SourcePageLink({
  documentId,
  page,
}: {
  documentId?: string | null;
  page?: number | null;
}) {
  if (!documentId || !page) return null;
  return (
    <a className="text-primary underline" href={`/api/documents/${documentId}#page=${page}`} target="_blank" rel="noreferrer">
      Página {page} do edital
    </a>
  );
}
