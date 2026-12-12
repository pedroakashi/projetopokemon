"use client";

import { useMemo, useState } from "react";
import { CardImage } from "@/components/card-image";
import { Icon } from "@/components/icons";
import { AskingPriceForm } from "@/components/asking-price-form";
import { DeleteCardButton } from "@/components/delete-card-button";
import { brl } from "@/lib/format";
import { splitSetName } from "@/lib/set-names-pt";
import type { CatalogCard } from "@/lib/data/catalog";
import type { CatalogAdminInfo } from "@/lib/data/admin";

const SORTS = {
  numero: "Número",
  valor: "Maior valor",
  nome: "Nome",
} as const;
type Sort = keyof typeof SORTS;

const LANGS = ["JP", "PT", "KR", "EN"] as const;
const NO_SET = "__sem-colecao";

type Group = { key: string; name: string; cards: CatalogCard[] };

// Pelo nome: coleções japonesas diferentes com a mesma equivalente brasileira ficam juntas.
const groupKey = (c: CatalogCard) => c.setName ?? c.setCode ?? NO_SET;

/** Separa as cartas por coleção, em ordem alfabética; "Outras cartas" por último. */
function groupBySet(cards: CatalogCard[]): Group[] {
  const map = new Map<string, Group>();
  for (const c of cards) {
    const key = groupKey(c);
    let g = map.get(key);
    if (!g) {
      g = { key, name: key === NO_SET ? "Outras cartas" : key, cards: [] };
      map.set(key, g);
    }
    g.cards.push(c);
  }
  return [...map.values()].sort((a, b) => (a.key === NO_SET ? 1 : b.key === NO_SET ? -1 : a.name.localeCompare(b.name, "pt")));
}

export function CatalogGrid({ cards, admin }: { cards: CatalogCard[]; admin: Record<string, CatalogAdminInfo> | null }) {
  const [q, setQ] = useState("");
  const [lang, setLang] = useState<string | null>(null);
  const [set, setSet] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("numero");

  const allGroups = useMemo(() => groupBySet(cards), [cards]);

  const groups = useMemo(() => {
    const term = q.trim().toLowerCase();
    const by: Record<Sort, (a: CatalogCard, b: CatalogCard) => number> = {
      numero: (a, b) => a.number - b.number || a.name.localeCompare(b.name),
      valor: (a, b) => (b.valueCents ?? -1) - (a.valueCents ?? -1),
      nome: (a, b) => a.name.localeCompare(b.name) || a.number - b.number,
    };
    return allGroups
      .filter((g) => !set || g.key === set)
      .map((g) => ({
        ...g,
        cards: g.cards
          .filter(
            (c) =>
              (!lang || c.language === lang) &&
              (!term || `${c.name} ${c.numberRaw} ${c.setName ?? ""}`.toLowerCase().includes(term)),
          )
          .sort(by[sort]),
      }))
      .filter((g) => g.cards.length > 0);
  }, [allGroups, q, lang, set, sort]);

  const langCount = (l: string) => cards.filter((c) => c.language === l).length;

  return (
    <section>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="relative flex-1 sm:max-w-sm">
          <span className="sr-only">Buscar</span>
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por nome, número ou coleção"
            className="h-11 w-full rounded-xl border border-line bg-surface pr-3 pl-10 text-sm text-text placeholder:text-muted/70 transition-colors duration-200 focus:border-gold/60 focus:outline-none"
          />
        </label>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label="Idioma" className="flex rounded-xl border border-line bg-surface p-1">
            {[null, ...LANGS.filter((l) => langCount(l) > 0)].map((l) => (
              <button
                key={l ?? "all"}
                onClick={() => setLang(l)}
                aria-pressed={lang === l}
                className={`h-9 rounded-lg px-3 text-sm transition-colors duration-200 ${
                  lang === l ? "bg-gold text-gold-ink font-semibold" : "text-muted hover:text-text"
                }`}
              >
                {l ?? "Todas"}
              </button>
            ))}
          </div>
          <label className="relative">
            <span className="sr-only">Ordenar dentro de cada coleção</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="h-11 appearance-none rounded-xl border border-line bg-surface pr-9 pl-3 text-sm text-text focus:border-gold/60 focus:outline-none"
            >
              {Object.entries(SORTS).map(([k, v]) => (
                <option key={k} value={k} className="bg-bg-2">
                  {v}
                </option>
              ))}
            </select>
            <svg className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </label>
        </div>
      </div>

      {/* Coleções: um toque filtra; "Todas" mostra todas, separadas por seção. */}
      <nav aria-label="Coleções" className="-mx-4 mb-8 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
          {[{ key: null, name: "Todas as coleções", count: cards.length }, ...allGroups.map((g) => ({ key: g.key, name: g.name, count: g.cards.length }))].map(
            (g) => {
              const active = set === g.key;
              return (
                <li key={g.key ?? "all"}>
                  <button
                    onClick={() => setSet(g.key)}
                    aria-pressed={active}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm whitespace-nowrap transition-colors duration-200 ${
                      active ? "border-gold bg-gold font-semibold text-gold-ink" : "border-line text-muted hover:border-line-strong hover:text-text"
                    }`}
                  >
                    <SetName name={g.name} />
                    <span className={`num text-xs ${active ? "opacity-75" : "opacity-60"}`}>{g.count}</span>
                  </button>
                </li>
              );
            },
          )}
        </ul>
      </nav>

      {admin && (
        <p className="mb-8 flex items-start gap-2 rounded-2xl border border-gold/25 bg-gold/[0.05] px-4 py-3 text-sm text-muted">
          <Icon name="lock" size={16} className="mt-0.5 shrink-0 text-gold" />
          <span>
            <strong className="font-medium text-text">Modo administrador.</strong> Só você vê o que pagou, o valor da Liga e o campo do preço pedido.
            Quem visita vê o preço pedido (ou o da Liga, se você não definiu um).
          </span>
        </p>
      )}

      {groups.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">Nenhuma carta encontrada.</p>
      ) : (
        <div className="space-y-14">
          {groups.map((g, gi) => {
            const copies = g.cards.reduce((s, c) => s + c.quantity, 0);
            return (
              <section key={g.key} aria-labelledby={`colecao-${gi}`}>
                <header className="mb-5 border-b border-line pb-3">
                  <h2 id={`colecao-${gi}`} className="font-display text-2xl font-semibold">
                    <SetName name={g.name} subClassName="text-base font-normal text-muted" />
                  </h2>
                  <p className="num mt-0.5 text-xs text-muted">
                    {g.cards.length} {g.cards.length === 1 ? "carta" : "cartas"}
                    {copies > g.cards.length ? ` · ${copies} cópias` : ""}
                  </p>
                </header>
                <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 sm:gap-x-5 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                  {g.cards.map((c, ci) => (
                    <li key={c.id} className="group">
                      <CardImage
                        src={c.image}
                        name={c.name}
                        numberRaw={c.numberRaw}
                        language={c.language}
                        illustrative={c.illustrative}
                        href={c.liga}
                        priority={gi === 0 && ci < 6}
                        sizes="(min-width:1280px) 200px, (min-width:768px) 22vw, 46vw"
                      />
                      <div className="mt-3 px-0.5">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate text-sm leading-snug font-medium" title={c.name}>
                            {c.name}
                          </h3>
                          {c.quantity > 1 && (
                            <span className="num shrink-0 rounded-md bg-surface-2 px-1.5 text-xs leading-5 text-muted" title={`${c.quantity} cópias`}>
                              ×{c.quantity}
                            </span>
                          )}
                        </div>
                        <div className="num truncate text-xs text-muted">{c.numberRaw}</div>
                        <div className="num mt-1 text-[15px] font-semibold text-gold">
                          {c.valueCents != null ? brl(c.valueCents) : <span className="text-sm font-normal text-muted">sem preço</span>}
                        </div>
                        {admin?.[c.id] && <AdminPrices id={c.id} name={c.name} quantity={c.quantity} info={admin[c.id]} />}
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </section>
  );
}

/** Pago, Liga e preço pedido de uma carta (só no modo administrador). */
function AdminPrices({ id, name, quantity, info }: { id: string; name: string; quantity: number; info: CatalogAdminInfo }) {
  const rows = [
    { label: quantity > 1 ? `Pago (${quantity}×)` : "Pago", value: info.paidCents },
    { label: "Liga hoje", value: info.ligaCents },
  ];
  return (
    <div className="mt-2 space-y-1.5 rounded-xl border border-gold/25 bg-gold/[0.04] p-2 text-xs">
      <dl className="space-y-0.5">
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between gap-2">
            <dt className="text-muted">{r.label}</dt>
            <dd className="num font-medium">{brl(r.value)}</dd>
          </div>
        ))}
      </dl>
      <div>
        <div className="mb-1 text-muted">Vou pedir</div>
        <AskingPriceForm cardId={id} askingCents={info.askingCents} compact />
      </div>
      <DeleteCardButton cardId={id} name={name} compact />
    </div>
  );
}

/** "Nihil Zero (Equilíbrio Perfeito)": o nome em português fica mais discreto. */
function SetName({ name, subClassName = "opacity-70" }: { name: string; subClassName?: string }) {
  const { main, sub } = splitSetName(name);
  return (
    <>
      {main}
      {sub && <span className={subClassName}> ({sub})</span>}
    </>
  );
}
