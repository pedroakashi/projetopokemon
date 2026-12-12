// Planilha das cartas: tire as que não quer mais e coloque as novas, tudo num arquivo só.
//
//   npm run cartas:exportar            -> gera minhas-cartas.csv com todas as cartas do banco
//   (abra no Excel / Google Planilhas, apague linhas, adicione linhas, salve como CSV)
//   npm run cartas:aplicar             -> só MOSTRA o que vai mudar (não grava nada)
//   npm run cartas:aplicar -- --apply  -> grava (antes faz uma cópia de segurança do banco)
//
// Regras:
// - Linha apagada  = carta removida do banco (com foto, preços e a parte dela nas compras).
// - Linha sem ID   = carta nova (como em /admin/cartas/nova, sem foto).
// - Linha com ID   = carta já cadastrada: nome, número, idioma, coleção, "Vou pedir",
//                    link da Liga e valor da Liga podem ser alterados. Qtd/Pago/Data só
//                    valem para cartas novas.
// O arquivo tem quanto você pagou: fica fora do git (.gitignore).
import "dotenv/config";
import { copyFileSync, readFileSync, writeFileSync } from "node:fs";
import { createPrismaClient } from "@/lib/prisma-client";
import { brl, parseBRL } from "@/lib/format";
import { currentPrice } from "@/lib/pricing";
import { splitNumber } from "@/lib/import/parse-lots";

const FILE = "minhas-cartas.csv";
const LANGUAGES = ["JP", "PT", "KR", "EN"] as const;
type Lang = (typeof LANGUAGES)[number];

const HEADER = [
  "ID (não mexa, vazio = carta nova)",
  "Coleção",
  "Nome",
  "Número",
  "Idioma (JP/PT/KR/EN)",
  "Qtd",
  "Valor Liga (R$)",
  "Vou pedir (R$)",
  "Pago (R$)",
  "Data da compra (DD/MM/AAAA)",
  "Link da Liga",
];

// ---------- CSV (separador ";" como o Excel em português) ----------

function toCsv(rows: string[][]) {
  const esc = (v: string) => (/[;"\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return "﻿" + rows.map((r) => r.map(esc).join(";")).join("\r\n") + "\r\n";
}

function parseCsv(text: string): string[][] {
  const firstLine = text.slice(0, text.search(/\r?\n|$/));
  const sep = (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') (cell += '"'), i++;
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) row.push(cell), (cell = "");
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell), rows.push(row), (row = []), (cell = "");
    } else cell += c;
  }
  if (cell || row.length) row.push(cell), rows.push(row);
  return rows;
}

/** O Excel às vezes salva em ANSI (Windows-1252) em vez de UTF-8. */
function readText(file: string) {
  const buf = readFileSync(file);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf).replace(/^﻿/, "");
  } catch {
    return new TextDecoder("windows-1252").decode(buf);
  }
}

// ---------- Exportar ----------

const db = createPrismaClient();

async function exportar() {
  const cards = await db.card.findMany({
    include: { prices: true, purchaseItems: { include: { purchase: true } } },
    orderBy: [{ setName: "asc" }, { name: "asc" }],
  });
  const rows = cards.map((c) => {
    const qty = c.purchaseItems.reduce((s, i) => s + i.quantity, 0);
    const paid = c.purchaseItems.reduce((s, i) => s + (i.allocatedCents ?? 0), 0);
    const first = c.purchaseItems.map((i) => i.purchase.purchaseDate).sort((a, b) => +a - +b)[0];
    const liga = currentPrice(c.prices)?.valueCents;
    const money = (cents: number | null | undefined) => (cents == null ? "" : (cents / 100).toFixed(2).replace(".", ","));
    return [
      c.id,
      c.setName ?? "",
      c.name,
      c.numberRaw,
      c.language,
      String(qty),
      money(liga),
      money(c.askingCents),
      money(paid),
      first ? first.toLocaleDateString("pt-BR", { timeZone: "UTC" }) : "",
      c.ligaUrl ?? "",
    ];
  });
  try {
    writeFileSync(FILE, toCsv([HEADER, ...rows]));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "EBUSY") throw new Error(`${FILE} está aberto no Excel. Feche e rode de novo.`);
    throw e;
  }
  console.log(`${FILE} gerado com ${rows.length} cartas.`);
}

// ---------- Aplicar ----------

type Row = {
  line: number;
  id: string;
  setName: string | null;
  name: string;
  numberRaw: string;
  language: Lang;
  qty: number;
  ligaCents: number | null;
  askingCents: number | null;
  paidCents: number;
  date: Date;
  ligaUrl: string | null;
};

function parseDay(s: string): Date | null {
  const m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
  if (!m) return null;
  const y = Number(m[3]) < 100 ? 2000 + Number(m[3]) : Number(m[3]);
  return new Date(Date.UTC(y, Number(m[2]) - 1, Number(m[1]), 12));
}

function today() {
  const iso = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12));
}

function readRows(errors: string[]): Row[] {
  const lines = parseCsv(readText(FILE));
  const out: Row[] = [];
  lines.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const v = (k: number) => (cells[k] ?? "").trim();
    if (cells.every((c) => !c.trim())) return; // linha vazia
    const err = (msg: string) => errors.push(`Linha ${line}: ${msg}`);

    const name = v(2);
    const numberRaw = v(3).replace(/^'/, "").replace(/\s+/g, "");
    if (!name) return err("falta o nome.");
    if (!numberRaw) return err(`"${name}" está sem número (ex.: 197/193).`);
    if (numberRaw.includes("?") || name.includes("?"))
      return err(`"${name} (${numberRaw})" tem "?" (o Excel perdeu um símbolo como ∞). Salve como "CSV UTF-8" e corrija a linha.`);
    if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(numberRaw) || /[a-z]{3}/i.test(numberRaw.split("/")[0] ?? ""))
      return err(`o Excel transformou o número de "${name}" em data (${numberRaw}). Digite com um apóstrofo na frente, ex.: '1/30`);
    const language = (v(4).toUpperCase() || "JP") as Lang;
    if (!LANGUAGES.includes(language)) return err(`idioma "${v(4)}" inválido (use JP, PT, KR ou EN).`);

    const money = (k: number, label: string) => {
      if (!v(k)) return null;
      const c = parseBRL(v(k));
      if (c == null) err(`${label} "${v(k)}" inválido (ex.: 80 ou 41,16).`);
      return c;
    };
    const qty = v(5) ? Number(v(5)) : 1;
    if (!Number.isInteger(qty) || qty < 1 || qty > 99) return err(`quantidade "${v(5)}" inválida (1 a 99).`);
    const date = v(9) ? parseDay(v(9)) : today();
    if (!date) return err(`data "${v(9)}" inválida (use DD/MM/AAAA).`);
    const ligaUrl = v(10) || null;
    if (ligaUrl && !/^https?:\/\//i.test(ligaUrl)) return err(`o link da Liga deve começar com https://`);

    out.push({
      line,
      id: v(0),
      setName: v(1) || null,
      name,
      numberRaw,
      language,
      qty,
      ligaCents: money(6, "valor da Liga"),
      askingCents: money(7, '"Vou pedir"'),
      paidCents: money(8, "valor pago") ?? 0,
      date,
      ligaUrl,
    });
  });
  return out;
}

async function aplicar(apply: boolean) {
  const errors: string[] = [];
  let rows: Row[];
  try {
    rows = readRows(errors);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") throw new Error(`${FILE} não existe. Rode antes: npm run cartas:exportar`);
    throw e;
  }

  const cards = await db.card.findMany({ include: { prices: true, purchaseItems: true } });
  const byId = new Map(cards.map((c) => [c.id, c]));
  const key = (r: { name: string; numberRaw: string; language: string }) => `${r.name.toLowerCase()}|${r.numberRaw}|${r.language}`;

  const seenIds = new Set<string>();
  const seenKeys = new Map<string, number>();
  for (const r of rows) {
    if (r.id) {
      if (!byId.has(r.id)) errors.push(`Linha ${r.line}: ID "${r.id}" não existe no banco (apague o ID se for carta nova).`);
      if (seenIds.has(r.id)) errors.push(`Linha ${r.line}: ID repetido (a mesma carta aparece 2 vezes).`);
      seenIds.add(r.id);
    }
    const k = key(r);
    if (seenKeys.has(k)) errors.push(`Linha ${r.line}: "${r.name} (${r.numberRaw})" ${r.language} repetida (linha ${seenKeys.get(k)}). Para 2 cópias use Qtd 2.`);
    seenKeys.set(k, r.line);
  }
  if (!rows.length) errors.push("A planilha não tem nenhuma carta. Por segurança nada foi feito (isso apagaria todas).");

  if (errors.length) {
    console.log("Corrija na planilha e rode de novo:\n  " + errors.join("\n  "));
    process.exitCode = 1;
    return;
  }

  const toDelete = cards.filter((c) => !seenIds.has(c.id));
  const toCreate = rows.filter((r) => !r.id);
  const toUpdate: { row: Row; changes: string[] }[] = [];
  const notes: string[] = [];
  for (const r of rows.filter((r) => r.id)) {
    const c = byId.get(r.id)!;
    const ch: string[] = [];
    if (r.name !== c.name) ch.push(`nome: ${c.name} -> ${r.name}`);
    if (r.numberRaw !== c.numberRaw) ch.push(`número: ${c.numberRaw} -> ${r.numberRaw}`);
    if (r.language !== c.language) ch.push(`idioma: ${c.language} -> ${r.language}`);
    if (r.setName !== c.setName) ch.push(`coleção: ${c.setName ?? "—"} -> ${r.setName ?? "—"}`);
    if (r.askingCents !== c.askingCents) ch.push(`vou pedir: ${brl(c.askingCents)} -> ${brl(r.askingCents)}`);
    if (r.ligaUrl !== c.ligaUrl) ch.push(`link da Liga alterado`);
    const liga = currentPrice(c.prices)?.valueCents ?? null;
    if (r.ligaCents != null && r.ligaCents !== liga) ch.push(`valor Liga: ${brl(liga)} -> ${brl(r.ligaCents)} (registrado hoje)`);
    const qty = c.purchaseItems.reduce((s, i) => s + i.quantity, 0);
    if (r.qty !== qty) notes.push(`Linha ${r.line}: Qtd de "${c.name}" não muda pela planilha (continua ${qty}).`);
    if (ch.length) toUpdate.push({ row: r, changes: ch });
  }
  // nome+número+idioma de uma carta nova/alterada não pode bater com uma carta que continua no banco
  for (const r of [...toCreate, ...toUpdate.map((u) => u.row)]) {
    const other = cards.find((c) => c.id !== r.id && seenIds.has(c.id) && key(c) === key(r));
    if (other) errors.push(`Linha ${r.line}: "${r.name} (${r.numberRaw})" ${r.language} já está cadastrada em outra linha.`);
  }
  if (errors.length) {
    console.log("Corrija na planilha e rode de novo:\n  " + errors.join("\n  "));
    process.exitCode = 1;
    return;
  }

  const fmt = (c: { name: string; numberRaw: string; language: string }) => `${c.name} (${c.numberRaw}) ${c.language}`;
  console.log(`\nREMOVER (${toDelete.length}):`);
  toDelete.forEach((c) => console.log(`  - ${fmt(c)}`));
  console.log(`\nNOVAS (${toCreate.length}):`);
  toCreate.forEach((r) =>
    console.log(`  + ${fmt(r)}  qtd ${r.qty}, pago ${brl(r.paidCents)}${r.ligaCents != null ? `, Liga ${brl(r.ligaCents)}` : ""}${r.askingCents != null ? `, vou pedir ${brl(r.askingCents)}` : ""}`),
  );
  console.log(`\nALTERADAS (${toUpdate.length}):`);
  toUpdate.forEach((u) => console.log(`  * ${fmt(u.row)}: ${u.changes.join("; ")}`));
  if (notes.length) console.log("\nAvisos:\n  " + notes.join("\n  "));

  if (!toDelete.length && !toCreate.length && !toUpdate.length) {
    console.log("\nNada para mudar.");
    return;
  }
  if (!apply) {
    console.log("\nNada foi gravado. Se estiver certo, rode:  npm run cartas:aplicar -- --apply");
    return;
  }

  const dbFile = (process.env.DATABASE_URL ?? "").replace(/^file:/, "");
  const backup = dbFile.replace(/\.db$/, "") + `.backup-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.db`;
  copyFileSync(dbFile, backup);

  const now = new Date();
  await db.$transaction(async (tx) => {
    for (const c of toDelete) {
      for (const item of c.purchaseItems) {
        await tx.purchaseItem.delete({ where: { id: item.id } });
        const left = await tx.purchaseItem.count({ where: { purchaseId: item.purchaseId } });
        if (!left) await tx.purchase.delete({ where: { id: item.purchaseId } });
        else if (item.allocatedCents) {
          // combo: o que sobrou do lote deixa de contar o valor da carta removida
          const p = await tx.purchase.findUniqueOrThrow({ where: { id: item.purchaseId } });
          await tx.purchase.update({ where: { id: p.id }, data: { paidTotalCents: Math.max(0, p.paidTotalCents - item.allocatedCents) } });
        }
      }
      await tx.card.delete({ where: { id: c.id } });
    }

    const setCodeFor = async (setName: string | null) => {
      if (!setName) return null;
      const same = await tx.card.findFirst({ where: { setName, setCode: { not: null } }, select: { setCode: true } });
      return same?.setCode ?? null;
    };

    for (const r of toCreate) {
      const card = await tx.card.create({
        data: {
          name: r.name,
          numberRaw: r.numberRaw,
          ...splitNumber(r.numberRaw),
          language: r.language,
          setName: r.setName,
          setCode: await setCodeFor(r.setName),
          ligaUrl: r.ligaUrl,
          askingCents: r.askingCents,
          askingUpdatedAt: r.askingCents != null ? now : null,
          status: "OK",
          statusReason: "Cadastrada pela planilha.",
        },
      });
      await tx.purchase.create({
        data: {
          paidTotalCents: r.paidCents,
          purchaseDate: r.date,
          items: { create: { cardId: card.id, quantity: r.qty, allocatedCents: r.paidCents, rawText: `${r.name} (${r.numberRaw})` } },
        },
      });
      if (r.ligaCents != null)
        await tx.priceHistory.create({ data: { cardId: card.id, valueCents: r.ligaCents, source: "LIGA_MANUAL", currency: "BRL", fetchedAt: r.date } });
    }

    for (const { row: r } of toUpdate) {
      const c = byId.get(r.id)!;
      await tx.card.update({
        where: { id: r.id },
        data: {
          name: r.name,
          numberRaw: r.numberRaw,
          ...splitNumber(r.numberRaw),
          language: r.language,
          setName: r.setName,
          ...(r.setName !== c.setName ? { setCode: await setCodeFor(r.setName) } : {}),
          ligaUrl: r.ligaUrl,
          askingCents: r.askingCents,
          ...(r.askingCents !== c.askingCents ? { askingUpdatedAt: now } : {}),
        },
      });
      const liga = currentPrice(c.prices)?.valueCents ?? null;
      if (r.ligaCents != null && r.ligaCents !== liga)
        await tx.priceHistory.create({ data: { cardId: r.id, valueCents: r.ligaCents, source: "LIGA_MANUAL", currency: "BRL", fetchedAt: now } });
    }
  });

  console.log(`\nGravado. Cópia do banco de antes: ${backup}`);
  console.log("Fotos das cartas novas: envie em /admin/cartas (npm run dev).");
  console.log("Para atualizar o site publicado: npm run site:db, depois commit + push.");
}

async function main() {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === "exportar") await exportar();
  else if (cmd === "aplicar") await aplicar(rest.includes("--apply"));
  else {
    console.log("Uso: npm run cartas:exportar  |  npm run cartas:aplicar [-- --apply]");
    process.exitCode = 1;
  }
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
