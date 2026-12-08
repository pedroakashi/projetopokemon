// Regras de preço compartilhadas (sem banco).
import type { PriceSource } from "@/generated/prisma/enums";

// Fontes que valem como "preço atual" (Cardmarket/TCGplayer são só referência).
const MAIN_SOURCES: PriceSource[] = ["LIGA_MANUAL", "MANUAL"];

type PriceRow = { valueCents: number; source: PriceSource; fetchedAt: Date };

/** Último preço Liga/manual da carta, ou null. */
export function currentPrice<T extends PriceRow>(prices: T[]): T | null {
  let best: T | null = null;
  for (const p of prices) {
    if (!MAIN_SOURCES.includes(p.source)) continue;
    if (!best || p.fetchedAt > best.fetchedAt) best = p;
  }
  return best;
}
