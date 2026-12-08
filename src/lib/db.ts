import "server-only";
import { PrismaClient } from "@/generated/prisma/client";
import { createPrismaClient } from "./prisma-client";

// Em desenvolvimento o Next recarrega módulos a cada edição; guardar o cliente
// em globalThis evita abrir uma conexão nova a cada recarga.
//
// Mas depois de "prisma generate" (ex.: tabela nova) a classe PrismaClient muda:
// o cliente guardado é de uma classe antiga e não conhece os modelos novos.
// Nesse caso ele é descartado e um novo é criado.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

const cached = globalForPrisma.prisma;
const stale = !!cached && !(cached instanceof PrismaClient);
if (stale) void (cached as { $disconnect(): Promise<void> }).$disconnect().catch(() => {});

export const db = cached && !stale ? cached : createPrismaClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
