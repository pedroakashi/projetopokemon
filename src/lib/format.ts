// Formatação compartilhada (servidor e cliente).

export function brl(cents: number | null | undefined) {
  if (cents == null) return "—";
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export function dateBR(d: Date | null | undefined) {
  if (!d) return "—";
  return d.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

/** Hoje no horário de Brasília, no formato do <input type="date"> (AAAA-MM-DD). */
export function todayISO() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
}

/** "41,16" | "R$ 41,16" | "80" | "1.234,50" -> centavos; inválido -> null. */
export function parseBRL(input: string): number | null {
  const cleaned = input.replace(/R\$/i, "").trim().replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

export const STATUS_LABEL = {
  OK: "OK",
  PENDENTE: "Pendente",
  NAO_ENCONTRADA: "Não encontrada",
} as const;

export const LANGUAGE_LABEL = { JP: "Japonesa", PT: "Português", KR: "Coreana", EN: "Inglês" } as const;
