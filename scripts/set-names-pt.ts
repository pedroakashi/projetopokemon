// Dá às coleções japonesas o nome "Nome japonês (Coleção brasileira)".
//
// Uso:  npm run sets:pt               -> simulação (mostra o que muda)
//       npm run sets:pt -- --apply    -> grava
//
// Só troca nomes automáticos (o nome da TCGdex em japonês ou o nome em PT puro):
// coleções que você renomeou em /admin/colecoes não são mexidas.
// A lista de nomes fica em src/lib/set-names-pt.ts.
import "dotenv/config";
import { createPrismaClient } from "@/lib/prisma-client";
import { SET_NAMES, setDisplayName } from "@/lib/set-names-pt";

const apply = process.argv.includes("--apply");
const JAPANESE = /[぀-ヿ一-鿿]/;

async function main() {
  const db = createPrismaClient();
  try {
    const rows = await db.card.groupBy({ by: ["setCode", "setName"], _count: true });
    let changed = 0;
    for (const r of rows) {
      const known = r.setCode ? SET_NAMES[r.setCode] : undefined;
      if (!known) continue;
      const target = setDisplayName(r.setCode, r.setName)!;
      const automatic = !r.setName || r.setName === known.pt || JAPANESE.test(r.setName) || r.setName === "30th CELEBRATION";
      if (r.setName === target || !automatic) continue;
      console.log(`${(r.setCode ?? "").padEnd(6)} ${r.setName}  ->  ${target}  (${r._count} carta${r._count > 1 ? "s" : ""})`);
      if (apply) {
        const res = await db.card.updateMany({ where: { setCode: r.setCode, setName: r.setName }, data: { setName: target } });
        changed += res.count;
      }
    }
    console.log(apply ? `\n${changed} cartas atualizadas.` : "\nSimulação. Use --apply para gravar.");
  } finally {
    await db.$disconnect();
  }
}

main();
