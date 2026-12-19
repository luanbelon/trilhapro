import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "Não informado";
  const date = typeof value === "string" ? parseISO(value) : value;
  if (Number.isNaN(date.getTime())) return "Não informado";
  return format(date, "dd/MM/yyyy", { locale: ptBR });
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "Não informado";
  const date = typeof value === "string" ? parseISO(value) : value;
  if (Number.isNaN(date.getTime())) return "Não informado";
  return format(date, "dd/MM/yyyy HH:mm", { locale: ptBR });
}

export function formatMoney(value: number | null | undefined): string {
  if (value === null || value === undefined) return "Não informado";
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function formatHours(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  if (rest === 0) return `${hours} h`;
  return `${hours} h ${rest} min`;
}
