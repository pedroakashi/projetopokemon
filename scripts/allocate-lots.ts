// Rateia o preço pago de cada combo entre as cartas (PurchaseItem.allocatedCents),
// proporcional ao valor da Liga de cada carta na data da compra.
//
// Uso:  npm run lots:allocate               -> mostra a tabela de conferência (não grava)
//       npm run lots:allocate -- --apply    -> grava
//
// Valor usado de cada carta: o último preço LIGA_MANUAL/MANUAL até o dia da
// compra (se não houver, o mais antigo). Item não identificado vale 0.
// Combo com alguma carta sem preço não é rateado (fica sem valor) e é avisado.
import "dotenv/config";
import { createPrismaClient } from "@/lib/prisma-client";
import { allocate } from "@/lib/allocation";
import { brl, dateBR } from "@/lib/format";

const apply = process.argv.includes("--apply");
const DAY = 24 * 60 * 60 * 1000;

async function main() {
  const db = createPrismaClient();
  try {
    const lots = await db.purchase.findMany({
      include: {
        items: {
          include: {
            card: {
              select: {
                name: true,
                numberRaw: true,
                prices: { where: { source: { in: ["LIGA_MANUAL", "MANUAL"] } }, orderBy: { fetchedAt: "asc" } },
              },
            },
          },
          orderBy: { id: "asc" },
        },
      },
      orderBy: [{ purchaseDate: "asc" }, { sourceLine: "asc" }],
    });

    const updates: { id: string; cents: number }[] = [];
    const warnings: string[] = [];
    const rows: string[] = [];

    for (const lot of lots) {
      const cutoff = lot.purchaseDate.getTime() + DAY;
      const weights = lot.items.map((it) => {
        if (!it.card) return 0;
        const prices = it.card.prices;
        const p = [...prices].reverse().find((x) => x.fetchedAt.getTime() <= cutoff) ?? prices[0];
        return p ? p.valueCents * it.quantity : null;
      });

      const label = `L${lot.sourceLine ?? "?"} ${dateBR(lot.purchaseDate)}`;
      if (weights.some((w) => w === null)) {
        const missing = lot.items.filter((_, i) => weights[i] === null).map((i) => `${i.card!.name} ${i.card!.numberRaw}`);
        warnings.push(`${label}: sem preço para ${missing.join(", ")} — combo não rateado.`);
        continue;
      }
      const parts = allocate(lot.paidTotalCents, weights as number[]);
      lot.items.forEach((it, i) => updates.push({ id: it.id, cents: parts[i] }));

      if (lot.items.length > 1) {
        rows.push(`\n${label} · pago ${brl(lot.paidTotalCents)}`);
        lot.items.forEach((it, i) => {
          const name = it.card ? `${it.card.name} ${it.card.numberRaw}` : it.rawText ?? "não identificado";
          const q = it.quantity > 1 ? ` ×${it.quantity}` : "";
          rows.push(`   ${(name + q).padEnd(40)} valor ${brl(weights[i]).padStart(9)}  →  pago aprox. ${brl(parts[i]).padStart(9)}`);
        });
      }
    }

    console.log("Conferência do rateio (combos com mais de uma carta):");
    console.log(rows.join("\n"));
    console.log(`\n${lots.length} lotes · ${updates.length} itens rateados · ${lots.filter((l) => l.items.length === 1).length} lotes de carta única (recebem o total pago).`);
    if (warnings.length) console.log("\nAvisos:\n  " + warnings.join("\n  "));

    if (!apply) {
      console.log("\nSimulação: nada gravado. Use --apply para gravar.");
      return;
    }
    await db.$transaction(updates.map((u) => db.purchaseItem.update({ where: { id: u.id }, data: { allocatedCents: u.cents } })));
    console.log(`\nGravado: ${updates.length} itens.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
