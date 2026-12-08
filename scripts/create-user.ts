// Cria (ou troca a senha de) um usuário administrador.
//
// Uso:  npm run user:create -- pedro
// A senha é pedida no terminal (não fica no histórico de comandos).
import "dotenv/config";
import { createInterface } from "node:readline";
import { Writable } from "node:stream";
import bcrypt from "bcryptjs";
import { createPrismaClient } from "@/lib/prisma-client";

function askHidden(question: string): Promise<string> {
  // Saída "muda" enquanto digita, para a senha não aparecer na tela.
  let muted = false;
  const out = new Writable({
    write(chunk, _enc, cb) {
      if (!muted) process.stdout.write(chunk);
      cb();
    },
  });
  const rl = createInterface({ input: process.stdin, output: out, terminal: true });
  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write("\n");
      resolve(answer);
    });
    muted = true;
  });
}

async function main() {
  const username = (process.argv[2] ?? "").trim().toLowerCase();
  if (!/^[a-z0-9._-]{3,32}$/.test(username)) {
    console.log("Uso: npm run user:create -- <usuario>   (3 a 32 caracteres: letras, números, . _ -)");
    process.exitCode = 1;
    return;
  }

  const password = await askHidden(`Senha para "${username}" (mínimo 10 caracteres): `);
  if (password.length < 10) {
    console.log("Senha curta demais. Nada foi gravado.");
    process.exitCode = 1;
    return;
  }
  const confirm = await askHidden("Repita a senha: ");
  if (confirm !== password) {
    console.log("As senhas não conferem. Nada foi gravado.");
    process.exitCode = 1;
    return;
  }

  const db = createPrismaClient();
  try {
    const passwordHash = await bcrypt.hash(password, 12);
    const existing = await db.user.findUnique({ where: { username } });
    await db.user.upsert({ where: { username }, update: { passwordHash }, create: { username, passwordHash } });
    console.log(existing ? `Senha de "${username}" atualizada.` : `Usuário "${username}" criado.`);
  } finally {
    await db.$disconnect();
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
