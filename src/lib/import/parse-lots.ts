// Parser do arquivo de compras (pokemonpreco.txt).
//
// Cada linha não vazia é um LOTE:
//   "Wailord ex (095/081) + Cinccino ex (103/083) - Pago R$20 - Dia 06/12 - Vale R$45"
// Partes:
//   itens  -> "Nome (numero/total)" separados por "+"; "Coreano" logo depois = carta KR;
//             "+ 3 EX" (sem número) = item não identificado com quantidade.
//   Pago   -> valor pago pelo lote inteiro.
//   Dia    -> dd/mm (ano assumido: 2026).
//   Vale   -> valor aproximado do lote na Liga (pode faltar ou ser "??").
//
// Módulo puro (sem banco), para poder ser testado e reutilizado.

export type ParsedLanguage = "JP" | "PT" | "KR" | "EN";

export interface ParsedCardRef {
  name: string;
  numberRaw: string; // "182JP/165"
  number: string | null; // "182"
  setTotal: string | null; // "165"
  language: ParsedLanguage;
}

export interface ParsedItem {
  card: ParsedCardRef | null; // null = não identificado ("3 EX")
  quantity: number;
  rawText: string;
}

export interface ParsedLot {
  sourceLine: number; // 1-based
  rawLine: string;
  items: ParsedItem[];
  paidTotalCents: number;
  purchaseDate: Date;
  dateMissing: boolean;
  valueCents: number | null; // "Vale" do lote
  warnings: string[];
}

export interface ParseResult {
  lots: ParsedLot[];
  errors: { sourceLine: number; rawLine: string; message: string }[];
}

const DEFAULT_YEAR = 2026;
// Sem "Dia" na linha: assumimos o mesmo dia das demais compras.
const DEFAULT_DATE = { day: 6, month: 12 };

// Exceções de idioma aprovadas (todas as demais cartas são japonesas).
// Chave: "nome|numero" normalizada.
const LANGUAGE_EXCEPTIONS: Record<string, ParsedLanguage> = {
  "raikou|050/30": "PT",
  "rayquaza-ex|085/30": "PT",
  "mega rayquaza ex|118/∞": "PT",
  "mega dragalge ex|118/086": "PT",
  "mr. mime|179/165": "KR",
};

export function parseMoneyToCents(text: string): number | null {
  // "41,16" -> 4116 ; "20" -> 2000 ; "1.234,50" -> 123450
  const cleaned = text.trim().replace(/\./g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * 100);
}

export function splitNumber(numberRaw: string): {
  number: string | null;
  setTotal: string | null;
} {
  const m = numberRaw.match(/^(\d+)[A-Za-z]*\/(.+)$/);
  if (!m) return { number: null, setTotal: null };
  return { number: m[1], setTotal: m[2].trim() };
}

function languageFor(name: string, numberRaw: string, koreanTag: boolean): ParsedLanguage {
  if (koreanTag) return "KR";
  return LANGUAGE_EXCEPTIONS[`${name.toLowerCase()}|${numberRaw}`] ?? "JP";
}

function parseItems(section: string, warnings: string[]): ParsedItem[] {
  const items: ParsedItem[] = [];
  const re = /\(([^()]+)\)/g;
  let cursor = 0;
  let m: RegExpExecArray | null;

  while ((m = re.exec(section))) {
    let before = section.slice(cursor, m.index);
    // "Coreano" logo após o número anterior marca a carta anterior como KR.
    const korean = before.match(/^\s*Coreano\b/i);
    if (korean) {
      const prev = items[items.length - 1];
      if (prev?.card) {
        prev.card.language = "KR";
        prev.rawText += " Coreano";
      }
      before = before.slice(korean[0].length);
    }

    const sep = before.match(/^[\s+\-]*/)?.[0] ?? "";
    const name = before.slice(sep.length).trim().replace(/\s+/g, " ");
    const numberRaw = m[1].trim().replace(/\s+/g, "");
    if (items.length > 0 && !sep.includes("+")) {
      warnings.push(
        `Separador "${sep.trim() || "(nenhum)"}" em vez de "+" antes de "${name} (${numberRaw})" — conferir se o item realmente faz parte do lote.`,
      );
    }

    const { number, setTotal } = splitNumber(numberRaw);
    if (!name) warnings.push(`Número (${numberRaw}) sem nome de carta.`);
    if (!number) warnings.push(`Número "${numberRaw}" fora do formato NNN/TTT.`);

    items.push({
      card: {
        name,
        numberRaw,
        number,
        setTotal,
        language: languageFor(name, numberRaw, false),
      },
      quantity: 1,
      rawText: `${name} (${numberRaw})`,
    });
    cursor = m.index + m[0].length;
  }

  // Resto depois do último número: "Coreano" e/ou "+ 3 EX".
  let rest = section.slice(cursor);
  const korean = rest.match(/^\s*Coreano\b/i);
  if (korean) {
    const prev = items[items.length - 1];
    if (prev?.card) {
      prev.card.language = "KR";
      prev.rawText += " Coreano";
    }
    rest = rest.slice(korean[0].length);
  }
  rest = rest.replace(/[\s\-]+$/, "").trim();
  if (rest) {
    const unknown = rest.match(/^\+?\s*(\d+)\s+(.+)$/);
    if (unknown) {
      items.push({ card: null, quantity: Number(unknown[1]), rawText: `${unknown[1]} ${unknown[2].trim()}` });
    } else {
      const text = rest.replace(/^\+\s*/, "");
      items.push({ card: null, quantity: 1, rawText: text });
      warnings.push(`Trecho "${text}" sem número de carta — importado como item não identificado.`);
    }
  }

  // Exceções de idioma dependem do nome final (após "Coreano" etc.).
  for (const it of items) {
    if (it.card && it.card.language === "JP") {
      it.card.language = languageFor(it.card.name, it.card.numberRaw, false);
    }
  }
  return items;
}

export function parseLotLine(rawLine: string, sourceLine: number): ParsedLot {
  const line = rawLine.trim();
  const warnings: string[] = [];

  const pagoIdx = line.search(/\bPago\b/i);
  if (pagoIdx < 0) throw new Error('Linha sem "Pago".');

  const itemsSection = line.slice(0, pagoIdx);
  const priceSection = line.slice(pagoIdx);

  const items = parseItems(itemsSection, warnings);
  if (items.length === 0) throw new Error("Nenhuma carta encontrada antes de \"Pago\".");

  const pago = priceSection.match(/Pago\s*(?:R\$)?\s*([\d.,]+)/i);
  const paidTotalCents = pago ? parseMoneyToCents(pago[1].replace(/[.,]$/, "")) : null;
  if (paidTotalCents == null) throw new Error("Valor pago não reconhecido.");

  const dia = priceSection.match(/Dia\s*(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?/i);
  const dateMissing = !dia;
  const day = dia ? Number(dia[1]) : DEFAULT_DATE.day;
  const month = dia ? Number(dia[2]) : DEFAULT_DATE.month;
  let year = dia?.[3] ? Number(dia[3]) : DEFAULT_YEAR;
  if (year < 100) year += 2000;
  // Meio-dia UTC: evita a data "voltar um dia" ao exibir em horário de Brasília.
  const purchaseDate = new Date(Date.UTC(year, month - 1, day, 12));
  if (dateMissing) warnings.push(`Sem "Dia" — data assumida ${String(day).padStart(2, "0")}/${month}/${year}.`);

  let valueCents: number | null = null;
  const vale = priceSection.match(/Vale(?:\s+aprox\.?)?\s*(?:R\$)?\s*([\d.,]+|\?+)/i);
  if (!vale) {
    warnings.push('Sem "Vale" — lote sem valor de referência.');
  } else if (/^\?+$/.test(vale[1])) {
    warnings.push('"Vale" = ?? — lote sem valor de referência.');
  } else {
    valueCents = parseMoneyToCents(vale[1].replace(/[.,]$/, ""));
    if (valueCents == null) warnings.push(`"Vale" não reconhecido: ${vale[1]}`);
  }

  return { sourceLine, rawLine: line, items, paidTotalCents, purchaseDate, dateMissing, valueCents, warnings };
}

export function parseLotsFile(content: string): ParseResult {
  const lots: ParsedLot[] = [];
  const errors: ParseResult["errors"] = [];
  content
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .forEach((raw, i) => {
      if (!raw.trim()) return;
      try {
        lots.push(parseLotLine(raw, i + 1));
      } catch (e) {
        errors.push({ sourceLine: i + 1, rawLine: raw.trim(), message: (e as Error).message });
      }
    });
  return { lots, errors };
}
