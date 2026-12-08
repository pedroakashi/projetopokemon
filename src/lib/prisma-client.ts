import { join } from "node:path";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { READ_ONLY } from "./site";

// Fábrica do cliente Prisma, usada pelo app (via src/lib/db.ts) e pelos
// scripts de terminal (create-user, importação, atualização de preços).
//
// No computador: SQLite em prisma/dev.db (DATABASE_URL).
// No site publicado (Vercel): só leitura de data/catalogo.db, que vai no git.
export function createPrismaClient(url = process.env.DATABASE_URL) {
  if (READ_ONLY) {
    return new PrismaClient({
      adapter: new PrismaBetterSqlite3({ url: join(process.cwd(), "data", "catalogo.db"), readonly: true, fileMustExist: true }),
    });
  }
  if (!url) throw new Error("DATABASE_URL não definida (veja .env.example)");
  return new PrismaClient({ adapter: new PrismaBetterSqlite3({ url }) });
}
