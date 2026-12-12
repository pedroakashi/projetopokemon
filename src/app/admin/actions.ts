"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { parseBRL } from "@/lib/format";
import { splitNumber } from "@/lib/import/parse-lots";

export type FormState = { ok?: string; error?: string };

/** "2026-12-06" (input type=date) -> meio-dia UTC; vazio -> agora. */
function parseDate(value: FormDataEntryValue | null): Date | null {
  const s = String(value ?? "").trim();
  if (!s) return new Date();
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12));
}

export async function addCardPrice(cardId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const cents = parseBRL(String(fd.get("value") ?? ""));
  if (cents == null || cents <= 0) return { error: "Valor inválido. Use por exemplo 80 ou 41,16." };
  const date = parseDate(fd.get("date"));
  if (!date) return { error: "Data inválida." };

  await db.priceHistory.create({
    data: { cardId, valueCents: cents, source: "LIGA_MANUAL", currency: "BRL", fetchedAt: date },
  });
  revalidatePath("/", "layout"); // admin e catálogo público
  return { ok: "Preço registrado." };
}

const text = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim() || null;

/**
 * Coleção digitada: nome e código (opcional). Se o código ficar vazio e já
 * existir uma carta com o mesmo nome de coleção, reaproveita o código dela.
 */
async function parseCollection(fd: FormData) {
  const setName = text(fd, "setName");
  let setCode = text(fd, "setCode");
  if (setName && !setCode) {
    const same = await db.card.findFirst({ where: { setName, setCode: { not: null } }, select: { setCode: true } });
    setCode = same?.setCode ?? null;
  }
  return { setName, setCode };
}

export async function updateCardInfo(cardId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const condition = text(fd, "condition");
  const notes = text(fd, "notes");
  const collection = await parseCollection(fd);
  await db.card.update({ where: { id: cardId }, data: { condition, notes, ...collection } });
  revalidatePath("/", "layout"); // admin e catálogo público
  return { ok: "Dados salvos." };
}

/** Link da Liga digitado: null se vazio, ou mensagem de erro. */
function parseLigaUrl(fd: FormData): { ligaUrl: string | null; error?: string } {
  const ligaUrl = text(fd, "ligaUrl");
  if (!ligaUrl) return { ligaUrl };
  let u: URL;
  try {
    u = new URL(ligaUrl);
  } catch {
    return { ligaUrl, error: "Isso não parece um link. Copie o endereço completo da página da carta (começa com https://)." };
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return { ligaUrl, error: "O link deve começar com https://" };
  return { ligaUrl };
}

export async function updateLigaUrl(cardId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const { ligaUrl, error } = parseLigaUrl(fd);
  if (error) return { error };
  await db.card.update({ where: { id: cardId }, data: { ligaUrl } });
  revalidatePath("/", "layout");
  return { ok: ligaUrl ? "Link salvo. A foto agora abre esta página." : "Link removido (volta a abrir a busca da Liga)." };
}

/** Preço que eu peço pela carta (anúncio). Vazio = tira o preço pedido (volta a mostrar a Liga). */
export async function setAskingPrice(cardId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const raw = String(fd.get("asking") ?? "").trim();
  const cents = raw ? parseBRL(raw) : null;
  if (raw && (cents == null || cents <= 0)) return { error: "Valor inválido. Ex.: 80 ou 41,16." };
  await db.card.update({ where: { id: cardId }, data: { askingCents: cents, askingUpdatedAt: new Date() } });
  revalidatePath("/", "layout");
  return { ok: cents == null ? "Preço removido." : "Preço salvo." };
}

/** Renomeia a coleção inteira (todas as cartas com esse nome). oldName null = cartas sem coleção. */
export async function renameCollection(oldName: string | null, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const newName = text(fd, "name");
  if (!newName) return { error: "Digite um nome." };
  if (newName.length > 120) return { error: "Nome longo demais." };
  if (newName === oldName) return { ok: "Nada mudou." };
  const merged = (await db.card.count({ where: { setName: newName } })) > 0;
  const res = await db.card.updateMany({ where: { setName: oldName }, data: { setName: newName } });
  revalidatePath("/", "layout");
  return { ok: merged ? `Renomeada e juntada à coleção que já tinha esse nome (${res.count} cartas).` : "Nome salvo." };
}

// ---------- Foto própria ----------

const MAX_PHOTO_BYTES = 900 * 1024;

/** Confere os primeiros bytes: não confia no tipo informado pelo navegador. */
function sniffImage(buf: Uint8Array): string | null {
  const at = (i: number, ...bytes: number[]) => bytes.every((b, k) => buf[i + k] === b);
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return "image/png";
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  return null;
}

type Photo = { data: Uint8Array<ArrayBuffer>; mime: string; width: number; height: number };

/** Lê e confere a foto enviada (campos photo, width, height). Sem foto -> null. */
async function readPhoto(fd: FormData): Promise<{ photo: Photo | null; error?: string }> {
  const file = fd.get("photo");
  if (!(file instanceof File) || file.size === 0) return { photo: null };
  if (file.size > MAX_PHOTO_BYTES) return { photo: null, error: "Foto grande demais mesmo depois de reduzida. Tente outra." };

  const data = new Uint8Array(await file.arrayBuffer());
  const mime = sniffImage(data);
  if (!mime) return { photo: null, error: "Formato não suportado. Use JPG, PNG ou WEBP." };
  const width = Number(fd.get("width"));
  const height = Number(fd.get("height"));
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 50 || height < 50 || width > 4000 || height > 4000) {
    return { photo: null, error: "Não consegui ler o tamanho da foto." };
  }
  return { photo: { data, mime, width, height } };
}

export async function uploadCardPhoto(cardId: string, _prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();
  const { photo, error } = await readPhoto(fd);
  if (error) return { error };
  if (!photo) return { error: "Escolha uma foto." };
  const { data, mime, width, height } = photo;

  const card = await db.card.findUnique({ where: { id: cardId }, select: { id: true } });
  if (!card) return { error: "Carta não encontrada." };

  await db.$transaction([
    db.cardPhoto.upsert({
      where: { cardId },
      create: { cardId, data, mime, width, height },
      update: { data, mime, width, height },
    }),
    db.card.update({ where: { id: cardId }, data: { customImagePath: `/fotos/${cardId}?v=${Date.now()}` } }),
  ]);
  revalidatePath("/", "layout");
  return { ok: "Foto trocada." };
}

export async function removeCardPhoto(cardId: string) {
  await requireAdmin();
  await db.$transaction([
    db.cardPhoto.deleteMany({ where: { cardId } }),
    db.card.update({ where: { id: cardId }, data: { customImagePath: null } }),
  ]);
  revalidatePath("/", "layout");
}

// ---------- Carta nova ----------

const LANGUAGES = ["JP", "PT", "KR", "EN"] as const;

/** Cadastra uma carta nova + a compra dela (+ preço da Liga, link e foto, se vierem). */
export async function createCard(_prev: FormState, fd: FormData): Promise<FormState> {
  await requireAdmin();

  const name = text(fd, "name");
  if (!name) return { error: "Digite o nome da carta." };
  const numberRaw = (text(fd, "numberRaw") ?? "").replace(/\s+/g, "");
  if (!numberRaw) return { error: "Digite o número da carta (ex.: 197/193)." };
  const { number, setTotal } = splitNumber(numberRaw);
  const language = String(fd.get("language") ?? "JP") as (typeof LANGUAGES)[number];
  if (!LANGUAGES.includes(language)) return { error: "Idioma inválido." };
  const collection = await parseCollection(fd);

  const quantity = Number(fd.get("quantity") || 1);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return { error: "Quantidade inválida (1 a 99)." };
  const paidCents = parseBRL(String(fd.get("paid") ?? ""));
  if (paidCents == null) return { error: "Valor pago inválido. Use por exemplo 80 ou 41,16 (0 se ganhou)." };
  const purchaseDate = parseDate(fd.get("purchaseDate"));
  if (!purchaseDate) return { error: "Data da compra inválida." };

  const ligaRaw = String(fd.get("ligaValue") ?? "").trim();
  const ligaCents = ligaRaw ? parseBRL(ligaRaw) : null;
  if (ligaRaw && (ligaCents == null || ligaCents <= 0)) return { error: "Valor da Liga inválido. Use por exemplo 80 ou 41,16." };

  const { ligaUrl, error: urlError } = parseLigaUrl(fd);
  if (urlError) return { error: urlError };
  const { photo, error: photoError } = await readPhoto(fd);
  if (photoError) return { error: photoError };

  const exists = await db.card.findUnique({
    where: { name_numberRaw_language: { name, numberRaw, language } },
    select: { id: true },
  });
  if (exists) return { error: "Essa carta já está cadastrada (mesmo nome, número e idioma). Abra-a em Cartas para editar." };

  const card = await db.$transaction(async (tx) => {
    const card = await tx.card.create({
      data: {
        name,
        numberRaw,
        number,
        setTotal,
        language,
        ...collection,
        ligaUrl,
        condition: text(fd, "condition"),
        status: "OK",
        statusReason: "Cadastrada à mão na área privada.",
      },
    });
    await tx.purchase.create({
      data: {
        paidTotalCents: paidCents,
        purchaseDate,
        items: { create: { cardId: card.id, quantity, allocatedCents: paidCents, rawText: `${name} (${numberRaw})` } },
      },
    });
    if (ligaCents != null) {
      await tx.priceHistory.create({
        data: { cardId: card.id, valueCents: ligaCents, source: "LIGA_MANUAL", currency: "BRL", fetchedAt: purchaseDate },
      });
    }
    if (photo) {
      await tx.cardPhoto.create({ data: { cardId: card.id, ...photo } });
      await tx.card.update({ where: { id: card.id }, data: { customImagePath: `/fotos/${card.id}?v=${Date.now()}` } });
    }
    return card;
  });

  revalidatePath("/", "layout");
  redirect(`/admin/cartas/${card.id}?nova=1`);
}

/** Escolhe uma das opções de uma carta PENDENTE. keepLanguage: a opção é só referência. */
export async function chooseCandidate(cardId: string, candidateId: string, keepLanguage: boolean) {
  await requireAdmin();
  const cand = await db.cardCandidate.findFirst({ where: { id: candidateId, cardId } });
  if (!cand) throw new Error("Opção não encontrada.");
  const card = await db.card.findUniqueOrThrow({ where: { id: cardId } });

  const langOf: Record<string, "PT" | "EN"> = { pt: "PT", en: "EN" };
  const newLang = !keepLanguage && card.language !== "KR" ? langOf[cand.tcgdexLang] : undefined;

  await db.$transaction([
    db.cardCandidate.deleteMany({ where: { cardId } }),
    db.card.update({
      where: { id: cardId },
      data: {
        tcgdexId: cand.tcgdexId,
        tcgdexLang: cand.tcgdexLang,
        setCode: cand.setCode,
        setName: cand.setName,
        imageUrl: cand.imageUrl,
        imageIsIllustrative: keepLanguage ? !!cand.imageUrl : cand.imageIsIllustrative,
        status: "OK",
        statusReason: keepLanguage
          ? `Versão ${card.language} não está na TCGdex; dados e imagem da versão ${cand.tcgdexLang.toUpperCase()} equivalente.`
          : "Escolhida manualmente entre as opções.",
        ...(newLang ? { language: newLang } : {}),
      },
    }),
  ]);
  revalidatePath("/", "layout"); // admin e catálogo público
}

// ---------- Apagar carta ----------

/**
 * Apaga a carta do catálogo (com foto, preços e a parte dela nas compras).
 * Compra só dela: some junto. Combo: continua com as outras cartas, sem o valor desta.
 */
export async function deleteCard(cardId: string, redirectTo?: string): Promise<FormState> {
  await requireAdmin();
  const card = await db.card.findUnique({ where: { id: cardId }, include: { purchaseItems: true } });
  if (!card) return { error: "Essa carta já foi apagada." };

  await db.$transaction(async (tx) => {
    for (const item of card.purchaseItems) {
      await tx.purchaseItem.delete({ where: { id: item.id } });
      const left = await tx.purchaseItem.count({ where: { purchaseId: item.purchaseId } });
      if (!left) await tx.purchase.delete({ where: { id: item.purchaseId } });
      else if (item.allocatedCents) {
        const p = await tx.purchase.findUniqueOrThrow({ where: { id: item.purchaseId } });
        await tx.purchase.update({ where: { id: p.id }, data: { paidTotalCents: Math.max(0, p.paidTotalCents - item.allocatedCents) } });
      }
    }
    await tx.card.delete({ where: { id: cardId } });
  });

  revalidatePath("/", "layout");
  if (redirectTo) redirect(redirectTo);
  return { ok: "Carta apagada." };
}
