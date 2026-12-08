import { PrismaClient } from "@/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { PrismaPg } from "@prisma/adapter-pg";

// Fábrica do cliente Prisma, usada pelo app (via src/lib/db.ts) e pelos
// scripts de terminal (create-user, importação, atualização de preços).
//
// Prisma 7 exige um "driver adapter". Escolhemos pelo formato da URL:
//   file:...         -> SQLite (desenvolvimento local)
//   postgres(ql)://  -> Postgres (produção: Neon/Supabase)
export function createPrismaClient(url = process.env.DATABASE_URL) {
  if (!url) throw new Error("DATABASE_URL não definida (veja .env.example)");

  const adapter = url.startsWith("file:")
    ? new PrismaBetterSqlite3({ url })
    : new PrismaPg({ connectionString: url });

  return new PrismaClient({ adapter });
}
