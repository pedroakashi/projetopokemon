// Cliente mínimo da API TCGdex (https://api.tcgdex.net/v2).
// Sem dependência do Next: usado pelos scripts de terminal e, depois, pela
// atualização de preços. O cache em disco é opcional (só nos scripts).
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";

export type TcgdexLang = "ja" | "pt" | "en" | "ko";

export interface TcgdexCardBrief {
  id: string;
  localId: string;
  name: string;
  image?: string;
}

export interface TcgdexSetBrief {
  id: string;
  name: string;
  cardCount?: { total?: number; official?: number };
}

export interface TcgdexSet extends TcgdexSetBrief {
  cards: TcgdexCardBrief[];
}

export interface TcgdexCard extends TcgdexCardBrief {
  category: "Pokemon" | "Trainer" | "Energy" | string;
  illustrator?: string;
  rarity?: string;
  dexId?: number[];
  set: TcgdexSetBrief;
}

const BASE = "https://api.tcgdex.net/v2";

export class Tcgdex {
  private lastRequest = 0;

  constructor(
    private opts: { cacheDir?: string; minIntervalMs?: number } = {},
  ) {
    if (opts.cacheDir) mkdirSync(opts.cacheDir, { recursive: true });
  }

  /** GET relativo a /v2. 404 => null. */
  async get<T>(path: string): Promise<T | null> {
    const cacheFile = this.opts.cacheDir
      ? join(this.opts.cacheDir, createHash("sha1").update(path).digest("hex") + ".json")
      : null;
    if (cacheFile && existsSync(cacheFile)) {
      return JSON.parse(readFileSync(cacheFile, "utf8")) as T | null;
    }

    // Educação com a API pública: no máximo uma requisição a cada N ms.
    const wait = this.lastRequest + (this.opts.minIntervalMs ?? 150) - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    this.lastRequest = Date.now();

    // 429/5xx são temporários: tenta de novo com espera crescente.
    let res = await fetch(BASE + path, { headers: { Accept: "application/json" } });
    for (let attempt = 1; attempt <= 4 && (res.status === 429 || res.status >= 500); attempt++) {
      await new Promise((r) => setTimeout(r, 1000 * 2 ** attempt));
      res = await fetch(BASE + path, { headers: { Accept: "application/json" } });
    }
    let data: T | null = null;
    if (res.status === 404) data = null;
    else if (!res.ok) throw new Error(`TCGdex ${res.status} em ${path}`);
    else data = (await res.json()) as T;

    if (cacheFile) writeFileSync(cacheFile, JSON.stringify(data));
    return data;
  }

  sets(lang: TcgdexLang) {
    return this.get<TcgdexSetBrief[]>(`/${lang}/sets`).then((r) => r ?? []);
  }

  set(lang: TcgdexLang, id: string) {
    return this.get<TcgdexSet>(`/${lang}/sets/${encodeURIComponent(id)}`);
  }

  card(lang: TcgdexLang, id: string) {
    return this.get<TcgdexCard>(`/${lang}/cards/${encodeURIComponent(id)}`);
  }

  /** Busca com filtros exatos, ex. { name: "Pinsir" } => ?name=eq:Pinsir */
  search(lang: TcgdexLang, filters: Record<string, string | number>) {
    const qs = Object.entries(filters)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(`eq:${v}`)}`)
      .join("&");
    return this.get<TcgdexCardBrief[]>(`/${lang}/cards?${qs}`).then((r) => r ?? []);
  }
}

/** URL da imagem em alta a partir do campo "image" (base sem extensão). */
export function tcgdexImageUrl(image: string | undefined, quality: "high" | "low" = "high") {
  return image ? `${image}/${quality}.webp` : null;
}
