// Registra preços da Liga por carta a partir de um arquivo de texto.
//
// Uso:  npm run prices:import -- data/liga-2026-12-06.txt 06/12/2026 [--apply]
// Formato de cada linha:  Nome (numero/total): valor     (# = comentário)
//
// Grava PriceHistory LIGA_MANUAL na data dada. Não duplica: se a carta já tem
// um registro LIGA_MANUAL nessa data, ele é atualizado para o valor novo.
import "dotenv/config";
import { readFileSync } from "node:fs";
import { createPrismaClient } from "@/lib/prisma-client";
import { brl, parseBRL } from "@/lib/format";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const [file, dateArg] = args.filter((a) => !a.startsWith("--"));

function parseDay(s: string | undefined) {
  const m = s?.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[3]), Number(m[2]) - 1, Number(m[1]), 12));
}

async function main() {
  const date = parseDay(dateArg);
  if (!file || !date) {
    console.log("Uso: npm run prices:import -- <arquivo> <DD/MM/AAAA> [--apply]");
    process.exitCode = 1;
    return;
  }

  const entries: { line: number; name: string; numberRaw: string; cents: number }[] = [];
  const errors: string[] = [];
  readFileSync(file, "utf8")
    .replace(/^﻿/, "")
    .split(/\r?\n/)
    .forEach((raw, i) => {
      const line = raw.trim();
      if (!line || line.startsWith("#")) return;
      const m = line.match(/^(.+?)\s*\(([^()]+)\)\s*:\s*(?:R\$)?\s*([\d.,]+)$/);
      const cents = m ? parseBRL(m[3]) : null;
      if (!m || cents == null) errors.push(`linha ${i + 1}: não entendi "${line}"`);
      else entries.push({ line: i + 1, name: m[1].trim(), numberRaw: m[2].replace(/\s+/g, ""), cents });
    });

  const db = createPrismaClient();
  try {
    const cards = await db.card.findMany({ select: { id: true, name: true, numberRaw: true } });
    const norm = (s: string) => s.toLowerCase().normalize("NFC");
    const resolved = entries.map((e) => ({
      ...e,
      matches: cards.filter((c) => norm(c.name) === norm(e.name) && c.numberRaw === e.numberRaw),
    }));
    for (const r of resolved) {
      if (r.matches.length !== 1)
        errors.push(`linha ${r.line}: ${r.name} (${r.numberRaw}) → ${r.matches.length ? "mais de uma carta" : "carta não encontrada no banco"}`);
    }
    const dup = new Set<string>();
    for (const r of resolved) {
      const k = r.matches[0]?.id;
      if (k && dup.has(k)) errors.push(`linha ${r.line}: ${r.name} (${r.numberRaw}) repetida no arquivo`);
      if (k) dup.add(k);
    }

    for (const r of resolved) console.log(`${r.matches.length === 1 ? "✔" : "✖"} ${r.name} (${r.numberRaw})`.padEnd(48) + brl(r.cents).padStart(10));
    if (errors.length) {
      console.log("\nProblemas:\n  " + errors.join("\n  ") + "\nNada foi gravado.");
      process.exitCode = 1;
      return;
    }
    if (!apply) {
      console.log(`\n${resolved.length} preço(s) prontos para ${dateArg}. Simulação: nada gravado. Use --apply para gravar.`);
      return;
    }

    let created = 0;
    let updated = 0;
    await db.$transaction(async (tx) => {
      for (const r of resolved) {
        const cardId = r.matches[0].id;
        const existing = await tx.priceHistory.findFirst({ where: { cardId, source: "LIGA_MANUAL", fetchedAt: date } });
        if (existing) {
          if (existing.valueCents !== r.cents) {
            await tx.priceHistory.update({ where: { id: existing.id }, data: { valueCents: r.cents } });
            updated++;
          }
        } else {
          await tx.priceHistory.create({ data: { cardId, valueCents: r.cents, source: "LIGA_MANUAL", currency: "BRL", fetchedAt: date } });
          created++;
        }
      }
    });
    console.log(`\nGravado: ${created} novo(s), ${updated} atualizado(s). Rode "npm run lots:allocate -- --apply" para refazer o rateio.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
