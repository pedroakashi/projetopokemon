// Gera data/catalogo.db: a cópia dos dados que vai para o site publicado (Vercel).
//
// O site publicado não usa serviço de banco: ele só LÊ este arquivo, que vai junto
// com o código no git. Para atualizar o site:
//   1. edite as cartas no seu computador (npm run dev -> área privada)
//   2. npm run site:db
//   3. commit + push
//
// Ficam de fora (o arquivo vai para o GitHub): login e senha, tentativas de login,
// quanto você pagou, observações e o histórico de valor dos combos.
// Mantido em .mjs (sem TypeScript) de propósito: o build da Vercel checa os tipos de todo .ts.
import Database from "better-sqlite3";
import { mkdirSync, rmSync } from "node:fs";

const SRC = "prisma/dev.db";
const OUT = "data/catalogo.db";

mkdirSync("data", { recursive: true });
rmSync(OUT, { force: true });

const src = new Database(SRC, { readonly: true, fileMustExist: true });
src.exec(`VACUUM INTO '${OUT}'`);
src.close();

const out = new Database(OUT);
out.exec(`
  DELETE FROM "LoginAttempt";
  DELETE FROM "User";
  DELETE FROM "LotValueHistory";
  UPDATE "Purchase" SET "paidTotalCents" = 0, "notes" = NULL, "rawLine" = NULL, "sourceLine" = NULL;
  UPDATE "PurchaseItem" SET "allocatedCents" = NULL;
  UPDATE "Card" SET "notes" = NULL;
`);
out.pragma("journal_mode = DELETE");
out.exec("VACUUM");
const n = out.prepare('SELECT count(*) AS n FROM "Card"').get().n;
const photos = out.prepare('SELECT count(*) AS n FROM "CardPhoto"').get().n;
out.close();

console.log(`${OUT} gerado: ${n} cartas, ${photos} fotos (sem login e sem valores pagos).`);
