"use client";

import { useMemo, useState } from "react";
import { updateVerticalizedAction } from "@/lib/actions/study";

type Row = {
  id: string;
  subject: string;
  title: string;
  priority: string;
  theoryDone: boolean;
  questionsDone: boolean;
  review24hDone: boolean;
  review7dDone: boolean;
  review30dDone: boolean;
  masteryPercent: number;
  notes: string;
  status: string;
};

export function VerticalizedTable({ rows }: { rows: Row[] }) {
  const [filter, setFilter] = useState("");
  const visible = useMemo(
    () => rows.filter((row) => `${row.subject} ${row.title} ${row.status}`.toLowerCase().includes(filter.toLowerCase())),
    [rows, filter],
  );

  async function toggle(id: string, field: keyof Row, value: boolean) {
    await updateVerticalizedAction(id, field, value);
  }

  return (
    <div>
      <input
        value={filter}
        onChange={(event) => setFilter(event.target.value)}
        placeholder="Filtrar por disciplina, tópico ou situação"
        className="mb-3 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
      />
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="text-muted">
              <th className="py-2">Disciplina</th>
              <th>Tópico</th>
              <th>Teoria</th>
              <th>Questões</th>
              <th>24h</th>
              <th>7d</th>
              <th>30d</th>
              <th>Domínio</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr key={row.id} className="border-t border-border">
                <td className="py-2">{row.subject}</td>
                <td>{row.title}</td>
                {(["theoryDone", "questionsDone", "review24hDone", "review7dDone", "review30dDone"] as const).map((field) => (
                  <td key={field}>
                    <input type="checkbox" defaultChecked={row[field]} onChange={(event) => toggle(row.id, field, event.target.checked)} />
                  </td>
                ))}
                <td>{row.masteryPercent}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
