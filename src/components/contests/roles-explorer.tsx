"use client";

import { useMemo, useState } from "react";
import { formatMoney } from "@/lib/format";

export type RoleCard = {
  id: string;
  name: string;
  education: string | null;
  area: string | null;
  specialty: string | null;
  initialPay: number | null;
  maximumPay: number | null;
  immediateVacancies: number | null;
  reserveList: number | null;
  benefits: string | null;
  cities: string[];
  states: string[];
  sourcePage: number | null;
};

export function RolesExplorer({ roles, documentId }: { roles: RoleCard[]; documentId?: string | null }) {
  const [name, setName] = useState("");
  const [education, setEducation] = useState("");
  const [area, setArea] = useState("");
  const [city, setCity] = useState("");
  const [state, setState] = useState("");
  const [minSalary, setMinSalary] = useState("");
  const [selected, setSelected] = useState<string[]>([]);

  const filtered = useMemo(() => {
    return roles.filter((role) => {
      if (name && !role.name.toLowerCase().includes(name.toLowerCase())) return false;
      if (education && !(role.education || "").toLowerCase().includes(education.toLowerCase())) return false;
      if (area && !(role.area || "").toLowerCase().includes(area.toLowerCase())) return false;
      if (city && !role.cities.some((item) => item.toLowerCase().includes(city.toLowerCase()))) return false;
      if (state && !role.states.some((item) => item.toLowerCase().includes(state.toLowerCase()))) return false;
      if (minSalary && (role.initialPay ?? 0) < Number(minSalary)) return false;
      return true;
    });
  }, [roles, name, education, area, city, state, minSalary]);

  const compared = roles.filter((role) => selected.includes(role.id)).slice(0, 3);

  function toggle(id: string) {
    setSelected((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length >= 3) return current;
      return [...current, id];
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-2 md:grid-cols-3">
        <input value={name} onChange={(event) => setName(event.target.value)} placeholder="Filtrar por nome" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
        <input value={education} onChange={(event) => setEducation(event.target.value)} placeholder="Escolaridade" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
        <input value={minSalary} onChange={(event) => setMinSalary(event.target.value)} placeholder="Salário mínimo" type="number" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
        <input value={area} onChange={(event) => setArea(event.target.value)} placeholder="Área" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
        <input value={city} onChange={(event) => setCity(event.target.value)} placeholder="Cidade" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
        <input value={state} onChange={(event) => setState(event.target.value)} placeholder="Estado" className="rounded-lg border border-border bg-background px-3 py-2 text-sm" />
      </div>
      <p className="text-sm text-muted">Selecione até 3 cargos para comparar lado a lado.</p>
      <div className="grid gap-3">
        {filtered.map((role) => (
          <article key={role.id} className="card p-4">
            <label className="flex items-start gap-2">
              <input type="checkbox" checked={selected.includes(role.id)} onChange={() => toggle(role.id)} />
              <span>
                <span className="font-semibold">{role.name}</span>
                <span className="mt-1 block text-sm text-muted">
                  {role.area ?? "Área não informada"} · {role.education ?? "Escolaridade não informada"}
                </span>
              </span>
            </label>
            <p className="mt-2 text-sm">Salário inicial: {formatMoney(role.initialPay)}</p>
            <p className="text-sm">
              Vagas imediatas: {role.immediateVacancies ?? "não informado"} · Reserva: {role.reserveList ?? "não informado"}
            </p>
            {documentId && role.sourcePage && (
              <a className="text-sm text-primary underline" href={`/api/documents/${documentId}#page=${role.sourcePage}`} target="_blank" rel="noreferrer">
                Página {role.sourcePage} do edital
              </a>
            )}
          </article>
        ))}
      </div>
      {compared.length > 0 && (
        <div className="grid gap-3 md:grid-cols-3">
          {compared.map((role) => (
            <article key={role.id} className="card p-4 text-sm">
              <h3 className="font-semibold">{role.name}</h3>
              <p>Escolaridade: {role.education ?? "não informado"}</p>
              <p>Área: {role.area ?? "não informado"}</p>
              <p>Salário: {formatMoney(role.initialPay)}</p>
              <p>Vagas: {role.immediateVacancies ?? "não informado"}</p>
              <p>Local: {[...role.cities, ...role.states].join(", ") || "não informado"}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
