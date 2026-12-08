// Etapa 4: liga cada carta do banco à carta certa na TCGdex.
//
// Uso:
//   npm run match:cards                    -> simulação (mostra o resultado, não grava)
//   npm run match:cards -- --apply         -> grava (só cartas que ainda não estão OK)
//   npm run match:cards -- --apply --all   -> refaz todas, inclusive as OK
//   npm run match:cards -- --pick "Pinsir 067/066" SV5a-067
//                                          -> escolhe uma das opções de uma carta PENDENTE
//   npm run match:cards -- --pick "Nome NNN/TTT" ID --keep-lang
//                                          -> idem, mas a opção é só referência (outro idioma):
//                                             mantém o idioma da carta e marca a imagem como ilustrativa
//
// Regra (aprovada): nome PT -> Pokédex (dexId, via TCGdex pt) -> coleção no idioma da
// carta com o mesmo total oficial e o mesmo número. Confere pelo dexId (Pokémon) ou
// pelo ilustrador (Treinador/Energia). Uma opção confirmada = OK; várias ou nenhuma
// confirmada = PENDENTE com as opções; nenhuma carta = NAO_ENCONTRADA.
// Nunca escolhe sozinho entre opções.
import "dotenv/config";
import { resolve } from "node:path";
import { createPrismaClient } from "@/lib/prisma-client";
import { setDisplayName } from "@/lib/set-names-pt";
import { Tcgdex, tcgdexImageUrl, type TcgdexCard, type TcgdexLang } from "@/lib/tcgdex";
import type { Language } from "@/generated/prisma/enums";

const args = process.argv.slice(2);
const api = new Tcgdex({ cacheDir: resolve(".cache/tcgdex"), minIntervalMs: 200 });

const LANG: Record<Language, TcgdexLang> = { JP: "ja", PT: "pt", KR: "ko", EN: "en" };

interface Reference {
  dexIds: Set<number>;
  illustrators: Set<string>; // ilustradores das cartas PT com esse nome exato
  categories: Set<string>;
}

interface Candidate {
  tcgdexId: string;
  tcgdexLang: TcgdexLang;
  name: string;
  number: string;
  setCode: string;
  setName: string;
  setTotal: string | null;
  imageUrl: string | null;
  imageIsIllustrative: boolean;
  confirmed: boolean;
  why: string;
}

type Outcome =
  | { status: "OK"; pick: Candidate; note?: string }
  | { status: "PENDENTE"; options: Candidate[]; reason: string }
  | { status: "NAO_ENCONTRADA"; reason: string };

// ---------- Referência pelo nome PT ----------

/** "Mega Starmie ex" -> "Starmie"; "Meowth de Galar" -> "Meowth"; "Magcargo do Ethan" -> "Magcargo". */
export function baseName(name: string) {
  return name
    .replace(/^Mega\s+/i, "")
    .replace(/\s+(ex|EX|GX|V|VMAX|VSTAR)$/u, "")
    .replace(/-(EX|GX|V|VMAX|VSTAR)$/u, "")
    .replace(/\s+(de|do|da|dos|das)\s+.+$/i, "")
    .replace(/\s+Luminescente$/i, "")
    .trim();
}

const refCache = new Map<string, Reference>();
async function reference(name: string): Promise<Reference> {
  if (refCache.has(name)) return refCache.get(name)!;
  const ref: Reference = { dexIds: new Set(), illustrators: new Set(), categories: new Set() };

  const variants = [...new Set([name, name.replace(/-/g, " "), baseName(name)])];
  for (const [i, v] of variants.entries()) {
    const briefs = await api.search("pt", { name: v });
    if (!briefs.length) continue;
    for (const b of briefs.slice(0, 8)) {
      const c = await api.card("pt", b.id);
      if (!c) continue;
      c.dexId?.forEach((d) => ref.dexIds.add(d));
      ref.categories.add(c.category);
      // Ilustrador só vale como prova quando o nome bate exatamente.
      if (i === 0 && c.illustrator) ref.illustrators.add(c.illustrator);
    }
    // Cartas PT novas às vezes vêm sem dexId: continua pelo nome base.
    if (ref.dexIds.size) break;
  }
  refCache.set(name, ref);
  return ref;
}

// Nomes japoneses usados pelas cartas de cada número da Pokédex ("ライチュウ", ...).
const jaNamesCache = new Map<number, string[]>();
async function jaNameMatches(cardName: string, dexIds: Set<number>) {
  for (const d of dexIds) {
    if (!jaNamesCache.has(d)) {
      const names = (await api.search("ja", { dexId: d })).map((b) => b.name);
      jaNamesCache.set(d, [...new Set(names)]);
    }
    // Só nomes "simples" (sem ex/V/prefixos) para evitar falso positivo.
    const bases = jaNamesCache.get(d)!.filter((n) => !/[A-Za-z\s]/.test(n));
    if (bases.some((n) => cardName === n || cardName.startsWith(n + "V") || cardName.startsWith(n + "ex"))) return true;
  }
  return false;
}

// ---------- Imagem ilustrativa ----------

async function illustrativeImage(card: TcgdexCard, ptName: string): Promise<string | null> {
  if (!card.illustrator) return null;
  const searches: [TcgdexLang, Record<string, string | number>][] = [];
  for (const lang of ["pt", "en"] as const) {
    if (card.dexId?.length) searches.push([lang, { dexId: card.dexId[0], illustrator: card.illustrator }]);
    else searches.push([lang, { name: ptName, illustrator: card.illustrator }]);
  }
  for (const [lang, filters] of searches) {
    const found = (await api.search(lang, filters)).filter((b) => b.image);
    if (!found.length) continue;
    if (found.length > 1 && card.rarity) {
      for (const b of found) {
        const full = await api.card(lang, b.id);
        if (full?.rarity === card.rarity && full.image) return tcgdexImageUrl(full.image);
      }
    }
    return tcgdexImageUrl(found[0].image);
  }
  return null;
}

// ---------- Candidatos ----------

async function toCandidate(c: TcgdexCard, lang: TcgdexLang, ptName: string, ref: Reference): Promise<Candidate> {
  let confirmed = false;
  let why = "";
  if (lang !== "ja" && lang !== "ko" && c.name.toLowerCase() === ptName.toLowerCase()) {
    confirmed = true;
    why = "nome igual";
  } else if (ref.dexIds.size && c.dexId?.some((d) => ref.dexIds.has(d))) {
    confirmed = true;
    why = `Pokédex #${c.dexId!.join("/")}`;
  } else if (!c.dexId?.length && ref.dexIds.size && (await jaNameMatches(c.name, ref.dexIds))) {
    // Carta japonesa sem dexId na TCGdex: compara com o nome japonês do Pokémon.
    confirmed = true;
    why = `nome japonês do Pokédex #${[...ref.dexIds].join("/")}`;
  } else if ((c.category !== "Pokemon" || !ref.dexIds.size) && c.illustrator && ref.illustrators.has(c.illustrator)) {
    confirmed = true;
    why = `ilustrador ${c.illustrator}`;
  } else {
    why = c.dexId?.length ? `Pokédex #${c.dexId.join("/")} não bate` : `${c.category}, sem confirmação`;
  }

  const own = tcgdexImageUrl(c.image);
  const image = own ?? (await illustrativeImage(c, ptName));
  return {
    tcgdexId: c.id,
    tcgdexLang: lang,
    name: c.name,
    number: c.localId,
    setCode: c.set.id,
    setName: setDisplayName(c.set.id, c.set.name) ?? c.set.name,
    setTotal: c.set.cardCount?.official != null ? String(c.set.cardCount.official) : null,
    imageUrl: image,
    imageIsIllustrative: !own && !!image,
    confirmed,
    why,
  };
}

async function findCards(lang: TcgdexLang, number: number, setTotal: string | null, ptName: string) {
  const found: TcgdexCard[] = [];
  const total = setTotal ? parseInt(setTotal, 10) : NaN; // "063" -> 63; "∞" -> NaN
  const sets = (await api.sets(lang)).filter((s) => !Number.isNaN(total) && s.cardCount?.official === total);
  for (const s of sets) {
    const detail = await api.set(lang, s.id);
    for (const b of detail?.cards ?? []) {
      if (parseInt(b.localId, 10) !== number) continue;
      const c = await api.card(lang, b.id);
      if (c) found.push(c);
    }
  }
  // Total fora do padrão (ex. "∞"): procurar pelo nome, se o idioma permitir.
  if (!found.length && lang !== "ja" && lang !== "ko") {
    for (const b of await api.search(lang, { name: ptName })) {
      if (parseInt(b.localId, 10) !== number) continue;
      const c = await api.card(lang, b.id);
      if (c) found.push(c);
    }
  }
  return found;
}

async function match(card: { name: string; number: string | null; setTotal: string | null; language: Language }): Promise<Outcome> {
  if (!card.number) return { status: "NAO_ENCONTRADA", reason: "Número da carta fora do formato NNN/TTT." };
  const num = parseInt(card.number, 10);
  const ref = await reference(card.name);

  let lang = LANG[card.language];
  let cards = await findCards(lang, num, card.setTotal, card.name);
  let note: string | undefined;
  if (!cards.length && lang === "ko") {
    // TCGdex quase não tem cartas coreanas: a japonesa é a mesma impressão.
    lang = "ja";
    cards = await findCards(lang, num, card.setTotal, card.name);
    note = "Carta coreana: dados e imagem da versão japonesa equivalente.";
  }

  if (!cards.length && lang === "ja") {
    // Nada no japonês: talvez a carta seja PT/EN (numeração de coleção ocidental).
    // Nunca troca o idioma sozinho: vira PENDENTE com as opções.
    for (const other of ["pt", "en"] as const) {
      const found = await findCards(other, num, card.setTotal, card.name);
      const opts = (await Promise.all(found.map((c) => toCandidate(c, other, card.name, ref)))).filter((c) => c.confirmed);
      if (opts.length)
        return {
          status: "PENDENTE",
          options: opts,
          reason: `Nenhuma japonesa ${card.number}/${card.setTotal}, mas existe em ${other.toUpperCase()} — a carta é ${other.toUpperCase()}? Escolher a opção muda o idioma.`,
        };
    }
  }

  const all = await Promise.all(cards.map((c) => toCandidate(c, lang, card.name, ref)));
  if (note) for (const c of all) c.imageIsIllustrative = c.imageIsIllustrative || !!c.imageUrl;
  const confirmed = all.filter((c) => c.confirmed);

  if (confirmed.length === 1) return { status: "OK", pick: confirmed[0], note };
  if (confirmed.length > 1)
    return { status: "PENDENTE", options: confirmed, reason: `${confirmed.length} cartas possíveis com o mesmo número — escolha uma.` };
  if (all.length)
    return {
      status: "PENDENTE",
      options: all,
      reason: ref.dexIds.size || ref.illustrators.size
        ? "Há carta(s) com esse número, mas o nome não confere — conferir."
        : `Nome "${card.name}" não encontrado na TCGdex PT para confirmar — conferir.`,
    };
  return {
    status: "NAO_ENCONTRADA",
    reason: `Nenhuma carta ${card.number}/${card.setTotal} em coleções ${lang} da TCGdex.`,
  };
}

// ---------- Gravação ----------

const db = createPrismaClient();

function candidateRow(c: Candidate) {
  return {
    tcgdexId: c.tcgdexId,
    tcgdexLang: c.tcgdexLang,
    name: c.name,
    number: c.number,
    setCode: c.setCode,
    setName: c.setName,
    setTotal: c.setTotal,
    imageUrl: c.imageUrl,
    imageIsIllustrative: c.imageIsIllustrative,
  };
}

async function applyPick(cardId: string, c: Omit<Candidate, "confirmed" | "why">, reason: string | null) {
  await db.$transaction([
    db.cardCandidate.deleteMany({ where: { cardId } }),
    db.card.update({
      where: { id: cardId },
      data: {
        tcgdexId: c.tcgdexId,
        tcgdexLang: c.tcgdexLang,
        setCode: c.setCode,
        setName: c.setName,
        imageUrl: c.imageUrl,
        imageIsIllustrative: c.imageIsIllustrative,
        status: "OK",
        statusReason: reason,
      },
    }),
  ]);
}

async function runPick(target: string, tcgdexId: string, keepLang: boolean) {
  const cards = await db.card.findMany({ include: { candidates: true } });
  const card = cards.find((c) => c.id === target || `${c.name} ${c.numberRaw}`.toLowerCase() === target.toLowerCase());
  if (!card) throw new Error(`Carta "${target}" não encontrada (use "Nome NNN/TTT").`);
  const cand = card.candidates.find((c) => c.tcgdexId.toLowerCase() === tcgdexId.toLowerCase());
  if (!cand) {
    throw new Error(`"${tcgdexId}" não é uma opção de ${card.name} ${card.numberRaw}. Opções: ${card.candidates.map((c) => c.tcgdexId).join(", ") || "nenhuma"}`);
  }
  const base = { ...cand, tcgdexLang: cand.tcgdexLang as TcgdexLang, setCode: cand.setCode ?? "", setName: cand.setName ?? "" };
  if (keepLang) {
    await applyPick(
      card.id,
      { ...base, imageIsIllustrative: !!cand.imageUrl },
      `Versão ${card.language} não está na TCGdex; dados e imagem da versão ${cand.tcgdexLang.toUpperCase()} equivalente.`,
    );
    console.log(`✔ ${card.name} ${card.numberRaw} [${card.language}] -> referência ${cand.tcgdexId} (${cand.setName}), imagem ilustrativa`);
    return;
  }
  await applyPick(card.id, base, "Escolhida manualmente entre as opções.");
  // Opção de outro idioma (ex. carta que parecia japonesa mas é PT): ajusta o idioma.
  const langOf: Record<string, Language> = { pt: "PT", en: "EN" };
  const newLang = langOf[cand.tcgdexLang];
  if (newLang && card.language !== newLang && card.language !== "KR") {
    await db.card.update({ where: { id: card.id }, data: { language: newLang } });
    console.log(`  idioma alterado: ${card.language} -> ${newLang}`);
  }
  console.log(`✔ ${card.name} ${card.numberRaw} -> ${cand.tcgdexId} (${cand.setName})`);
}

async function main() {
  const pickIdx = args.indexOf("--pick");
  if (pickIdx >= 0) return runPick(args[pickIdx + 1], args[pickIdx + 2], args.includes("--keep-lang"));

  const apply = args.includes("--apply");
  const all = args.includes("--all");
  const cards = await db.card.findMany({
    where: all ? {} : { status: { not: "OK" } },
    orderBy: [{ setTotal: "asc" }, { number: "asc" }],
  });
  console.log(`${cards.length} carta(s) para conferir na TCGdex${apply ? "" : " (simulação)"}.\n`);

  const tally = { OK: 0, PENDENTE: 0, NAO_ENCONTRADA: 0 };
  for (const card of cards) {
    const label = `${card.name} ${card.numberRaw}${card.language !== "JP" ? ` [${card.language}]` : ""}`;
    let out: Outcome;
    try {
      out = await match(card);
    } catch (e) {
      console.log(`✖ ${label}: erro ${(e as Error).message} — tente de novo mais tarde.`);
      continue;
    }
    tally[out.status]++;

    if (out.status === "OK") {
      const p = out.pick;
      const img = p.imageUrl ? (p.imageIsIllustrative ? "imagem ilustrativa" : "imagem") : "sem imagem";
      console.log(`✔ ${label}  ->  ${p.tcgdexId} ${p.name} (${p.setName}) · ${p.why} · ${img}`);
      if (apply) await applyPick(card.id, p, out.note ?? null);
    } else if (out.status === "PENDENTE") {
      console.log(`? ${label}  ->  ${out.reason}`);
      for (const o of out.options) console.log(`      ${o.tcgdexId.padEnd(12)} ${o.name} (${o.setName}) · ${o.why}${o.imageUrl ? "" : " · sem imagem"}`);
      if (apply) {
        await db.$transaction([
          db.cardCandidate.deleteMany({ where: { cardId: card.id } }),
          db.cardCandidate.createMany({ data: out.options.map((o) => ({ cardId: card.id, ...candidateRow(o) })) }),
          db.card.update({ where: { id: card.id }, data: { status: "PENDENTE", statusReason: out.reason } }),
        ]);
      }
    } else {
      console.log(`✖ ${label}  ->  ${out.reason}`);
      if (apply) {
        await db.$transaction([
          db.cardCandidate.deleteMany({ where: { cardId: card.id } }),
          db.card.update({ where: { id: card.id }, data: { status: "NAO_ENCONTRADA", statusReason: out.reason } }),
        ]);
      }
    }
  }

  console.log(`\nOK: ${tally.OK}   Pendentes: ${tally.PENDENTE}   Não encontradas: ${tally.NAO_ENCONTRADA}`);
  if (!apply) console.log("Nada foi gravado (simulação). Para gravar: npm run match:cards -- --apply");
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
