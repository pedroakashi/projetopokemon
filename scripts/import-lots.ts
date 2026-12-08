// Importa o arquivo de compras (pokemonpreco.txt) para o banco.
//
// Uso:
//   npm run import:lots                      -> só mostra o que seria importado (não grava)
//   npm run import:lots -- --apply           -> grava (recusa se já houver lotes importados)
//   npm run import:lots -- --apply --replace -> apaga os lotes importados antes e grava de novo
//   npm run import:lots -- arquivo.txt ...   -> outro arquivo
//
// O que grava:
//   Card            uma por (nome, número, idioma), status PENDENTE (a etapa 4 faz a
//                   correspondência com a TCGdex). Cartas existentes são reaproveitadas.
//   Purchase        um por linha, com a linha original.
//   PurchaseItem    um por carta (ou item não identificado, ex. "3 EX").
//   LotValueHistory o "Vale" do lote, fonte LIGA_MANUAL.
//   PriceHistory    o "Vale" como preço unitário, SÓ em lotes de uma carta só
//                   (lote com várias cartas não diz quanto vale cada uma).
import "dotenv/config";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createPrismaClient } from "@/lib/prisma-client";
import { parseLotsFile, type ParsedLot } from "@/lib/import/parse-lots";

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const replace = args.includes("--replace");
const file = resolve(args.find((a) => !a.startsWith("--")) ?? "pokemonpreco.txt");

const brl = (cents: number | null) =>
  cents == null ? "—" : (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
const cardKey = (c: { name: string; numberRaw: string; language: string }) =>
  `${c.name}|${c.numberRaw}|${c.language}`;

function report(lots: ParsedLot[], errors: ReturnType<typeof parseLotsFile>["errors"]) {
  for (const lot of lots) {
    const items = lot.items
      .map((it) => (it.card ? `${it.card.name} ${it.card.numberRaw}${it.card.language !== "JP" ? ` [${it.card.language}]` : ""}` : `?? ${it.rawText}`))
      .join(" + ");
    console.log(`L${String(lot.sourceLine).padStart(2)}  ${brl(lot.paidTotalCents).padStart(10)} → vale ${brl(lot.valueCents).padStart(10)}  ${items}`);
    for (const w of lot.warnings) console.log(`      ⚠ ${w}`);
  }
  for (const e of errors) console.log(`L${e.sourceLine}  ✖ ${e.message}\n      ${e.rawLine}`);

  const distinct = new Map<string, number>();
  for (const lot of lots) for (const it of lot.items) if (it.card) distinct.set(cardKey(it.card), (distinct.get(cardKey(it.card)) ?? 0) + it.quantity);
  const unknown = lots.flatMap((l) => l.items.filter((i) => !i.card));
  const paid = lots.reduce((s, l) => s + l.paidTotalCents, 0);
  const value = lots.reduce((s, l) => s + (l.valueCents ?? 0), 0);
  const copies = [...distinct.values()].reduce((a, b) => a + b, 0);

  console.log("\nResumo");
  console.log(`  Lotes: ${lots.length}   Erros: ${errors.length}   Avisos: ${lots.reduce((s, l) => s + l.warnings.length, 0)}`);
  console.log(`  Cartas distintas: ${distinct.size}   Cópias: ${copies}   Itens não identificados: ${unknown.map((u) => u.rawText).join(", ") || "nenhum"}`);
  console.log(`  Total pago: ${brl(paid)}   Total "vale": ${brl(value)}`);
}

async function main() {
  const { lots, errors } = parseLotsFile(readFileSync(file, "utf8"));
  console.log(`Arquivo: ${file}\n`);
  report(lots, errors);

  if (errors.length) {
    console.log("\nHá linhas com erro: corrija o arquivo antes de importar.");
    process.exitCode = 1;
    return;
  }
  if (!apply) {
    console.log("\nNada foi gravado (simulação). Para gravar: npm run import:lots -- --apply");
    return;
  }

  const db = createPrismaClient();
  try {
    const existing = await db.purchase.count({ where: { sourceLine: { not: null } } });
    if (existing && !replace) {
      console.log(`\nJá existem ${existing} lotes importados. Use --apply --replace para apagá-los e importar de novo.`);
      process.exitCode = 1;
      return;
    }

    await db.$transaction(async (tx) => {
      if (existing) {
        // Cascade apaga itens e histórico de valor dos lotes. Cartas ficam
        // (podem já ter correspondência/imagem da etapa 4).
        await tx.purchase.deleteMany({ where: { sourceLine: { not: null } } });
      }

      const cardIds = new Map<string, string>();
      let newCards = 0;
      let newPrices = 0;

      for (const lot of lots) {
        for (const it of lot.items) {
          if (!it.card || cardIds.has(cardKey(it.card))) continue;
          const c = it.card;
          const where = { name_numberRaw_language: { name: c.name, numberRaw: c.numberRaw, language: c.language } };
          const found = await tx.card.findUnique({ where, select: { id: true } });
          const card =
            found ??
            (await tx.card.create({
              data: {
                name: c.name,
                numberRaw: c.numberRaw,
                number: c.number,
                setTotal: c.setTotal,
                language: c.language,
                status: "PENDENTE",
                statusReason: "Aguardando correspondência com a TCGdex (etapa 4).",
              },
              select: { id: true },
            }));
          if (!found) newCards++;
          cardIds.set(cardKey(c), card.id);
        }

        const single = lot.items.length === 1 && lot.items[0].quantity === 1 && lot.items[0].card;
        await tx.purchase.create({
          data: {
            paidTotalCents: lot.paidTotalCents,
            purchaseDate: lot.purchaseDate,
            rawLine: lot.rawLine,
            sourceLine: lot.sourceLine,
            notes: lot.warnings.length ? `Conferir: ${lot.warnings.join(" | ")}` : null,
            items: {
              create: lot.items.map((it) => ({
                cardId: it.card ? cardIds.get(cardKey(it.card)) : null,
                quantity: it.quantity,
                rawText: it.rawText,
                allocatedCents: single ? lot.paidTotalCents : null,
              })),
            },
            valueHistory:
              lot.valueCents != null
                ? { create: { valueCents: lot.valueCents, source: "LIGA_MANUAL", date: lot.purchaseDate } }
                : undefined,
          },
        });

        if (single && lot.valueCents != null) {
          const cardId = cardIds.get(cardKey(lot.items[0].card!))!;
          const dup = await tx.priceHistory.findFirst({
            where: { cardId, source: "LIGA_MANUAL", valueCents: lot.valueCents, fetchedAt: lot.purchaseDate },
          });
          if (!dup) {
            await tx.priceHistory.create({
              data: { cardId, valueCents: lot.valueCents, source: "LIGA_MANUAL", currency: "BRL", fetchedAt: lot.purchaseDate },
            });
            newPrices++;
          }
        }
      }

      console.log(`\nGravado: ${lots.length} lotes, ${newCards} cartas novas (${cardIds.size} usadas), ${newPrices} preços Liga.`);
      console.log("Agora rode: npm run lots:allocate -- --apply   (rateio do preço pago dos combos)");
    });
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
