// Camada de acesso (DAL) da autenticação. Toda página e toda Server Action do
// admin chama requireAdmin(): o proxy.ts é só um filtro otimista.
import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { SESSION_COOKIE, SESSION_DAYS, signSession, verifySession } from "@/lib/session-token";
import { READ_ONLY } from "@/lib/site";

export async function createSession(userId: string) {
  const token = await signSession(userId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
}

export async function deleteSession() {
  (await cookies()).delete(SESSION_COOKIE);
}

/** Usuário logado ou null. Confere no banco (usuário apagado = sessão inválida). */
export async function getCurrentUser() {
  if (READ_ONLY) return null; // site publicado: ninguém entra (só leitura)
  const userId = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!userId) return null;
  return db.user.findUnique({ where: { id: userId }, select: { id: true, username: true } });
}

/** Exige login; senão manda para /login. */
export async function requireAdmin() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
