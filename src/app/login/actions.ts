"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession, deleteSession } from "@/lib/auth";
import { READ_ONLY } from "@/lib/site";

export type LoginState = { error?: string; username?: string };

const WINDOW_MS = 15 * 60 * 1000;
const MAX_FAILS_PER_USER = 5;
const MAX_FAILS_PER_IP = 10;
// Hash fixo para comparar quando o usuário não existe (mesmo tempo de resposta).
const DUMMY_HASH = "$2b$12$VUu51pPOPJhnc/7AXJJojuGB.LoVXjXBR3g/fpiWjdAswI1RIg8/u";

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "local";
}

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!username || !password) return { error: "Preencha usuário e senha.", username };
  if (READ_ONLY) return { error: "A área privada só funciona no seu computador.", username };

  const ip = await clientIp();
  const since = new Date(Date.now() - WINDOW_MS);
  const [failsUser, failsIp] = await Promise.all([
    db.loginAttempt.count({ where: { username, success: false, createdAt: { gte: since } } }),
    db.loginAttempt.count({ where: { ip, success: false, createdAt: { gte: since } } }),
  ]);
  if (failsUser >= MAX_FAILS_PER_USER || failsIp >= MAX_FAILS_PER_IP) {
    return { error: "Muitas tentativas erradas. Espere 15 minutos e tente de novo.", username };
  }

  const user = await db.user.findUnique({ where: { username } });
  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);
  await db.loginAttempt.create({ data: { ip, username, success: ok && !!user } });

  if (!ok || !user) return { error: "Usuário ou senha incorretos.", username };

  await createSession(user.id);
  redirect("/admin");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
