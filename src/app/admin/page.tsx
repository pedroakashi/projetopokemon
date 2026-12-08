import Link from "next/link";
import { getPainel } from "@/lib/data/admin";
import { CardImage } from "@/components/card-image";
import { DeltaPill, StatTile } from "@/components/ui";
import { Icon } from "@/components/icons";
import { brl, dateBR } from "@/lib/format";

type Painel = Awaited<ReturnType<typeof getPainel>>;
type Combo = Painel["combos"][number];

export default async function Painel() {
  const { combos, summary: s } = await getPainel();
  const up = s.profit >= 0;

  return (
    <main className="space-y-10">
      <header className="animate-rise">
        <p className="mb-2 text-xs font-medium tracking-[0.2em] text-gold uppercase">Área privada</p>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">Seu fichário</h1>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4" aria-label="Resumo">
        <StatTile icon="wallet" label="Total pago" value={brl(s.paid)} hint={`em ${combos.length} compras`} />
        <StatTile icon="coins" label="Valor atual" value={brl(s.value)} tone="gold" hint="último preço da Liga" />
        <StatTile
          icon={up ? "trendUp" : "trendDown"}
          label={up ? "Lucro" : "Prejuízo"}
          value={`${up ? "+" : "−"}${brl(Math.abs(s.profit))}`}
          tone={up ? "gain" : "loss"}
          hint={s.paid ? `${up ? "+" : "−"}${Math.abs(Math.round((s.profit / s.paid) * 100))}% sobre o pago` : undefined}
        />
        <StatTile icon="cards" label="Cartas" value={s.copies} hint={`${s.cards} diferentes`} />
      </section>

      {(s.pending > 0 || s.notFound > 0 || s.combosWithoutValue > 0) && (
        <section className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-2xl border border-gold/25 bg-gold/[0.06] px-4 py-3 text-sm">
          <span className="flex items-center gap-2 font-medium text-gold">
            <Icon name="alert" size={16} /> A conferir
          </span>
          {s.pending > 0 && (
            <Link className="underline-offset-4 hover:underline" href="/admin/cartas?status=PENDENTE">
              {s.pending} carta(s) pendente(s)
            </Link>
          )}
          {s.notFound > 0 && (
            <Link className="underline-offset-4 hover:underline" href="/admin/cartas?status=NAO_ENCONTRADA">
              {s.notFound} sem dados da TCGdex (sem foto)
            </Link>
          )}
          {s.combosWithoutValue > 0 && <span>{s.combosWithoutValue} combo(s) com carta sem preço</span>}
        </section>
      )}

      <section className="space-y-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-semibold">Combos</h2>
          <span className="text-sm text-muted">{combos.length} compras</span>
        </div>
        {/* Grade densa: combos de 1–2 cartas ocupam uma coluna; de 3+ cartas, duas. */}
        <div className="grid grid-flow-row-dense items-start gap-4 sm:gap-5 md:grid-cols-2 xl:grid-cols-3">
          {combos.map((c) => (
            <ComboPage key={c.id} combo={c} />
          ))}
        </div>
      </section>
    </main>
  );
}

/** Um combo como página de fichário: argolas à esquerda, cartas em "bolsos". */
function ComboPage({ combo: c }: { combo: Combo }) {
  const single = c.items.length === 1 && c.items[0].quantity === 1;
  const delta = c.valueCents != null ? c.valueCents - c.paidCents : null;

  return (
    <article
      id={`combo-${c.id}`}
      className={`relative scroll-mt-24 overflow-hidden rounded-3xl border border-line bg-surface pl-7 transition-colors duration-200 hover:border-line-strong sm:pl-9 ${
        c.items.length >= 3 ? "md:col-span-2" : ""
      }`}
    >
      {/* argolas do fichário */}
      <div aria-hidden="true" className="absolute inset-y-0 left-0 flex w-7 flex-col items-center justify-evenly border-r border-dashed border-line bg-surface sm:w-9">
        {[0, 1, 2].map((i) => (
          <span key={i} className="size-3 rounded-full bg-bg shadow-[inset_0_1px_2px_rgb(0_0_0/0.6)] ring-1 ring-line-strong sm:size-3.5" />
        ))}
      </div>

      <div className="p-4 sm:p-5">
        <header className="mb-4 space-y-2">
          <h3 className="text-[15px] leading-snug">
            {single ? (
              <>
                <span className="text-muted">Dia {dateBR(c.date)}, você pagou </span>
                <strong className="num font-semibold">{brl(c.paidCents)}</strong>
                <span className="text-muted"> nesta carta</span>
              </>
            ) : (
              <>
                <span className="font-display font-semibold">Combo de {dateBR(c.date)}</span>
                <span className="text-muted"> — Você pagou </span>
                <strong className="num font-semibold">{brl(c.paidCents)}</strong>
              </>
            )}
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm">
            {c.valueCents != null ? (
              <>
                <span className="text-muted">
                  Vale hoje aprox. <strong className="num font-semibold text-gold">{brl(c.valueCents)}</strong>
                </span>
                <DeltaPill cents={delta!} base={c.paidCents} />
              </>
            ) : (
              <span className="text-muted">Sem valor atual para todas as cartas</span>
            )}
          </div>
        </header>

        <ul className="flex flex-wrap gap-3">
          {c.items.map((it) => (
            <li key={it.id} className="w-[calc(50%-6px)] rounded-2xl bg-bg/40 p-2.5 sm:w-[148px] ring-1 ring-line [box-shadow:inset_0_1px_0_rgb(255_255_255/0.04)] sm:p-3">
              {it.card ? (
                <>
                  <CardImage
                    src={it.card.image}
                    name={it.card.name}
                    numberRaw={it.card.numberRaw}
                    language={it.card.language}
                    illustrative={it.card.illustrative}
                    href={it.card.liga}
                    sizes="(min-width:640px) 124px, 40vw"
                  />
                  <div className="mt-2.5 px-0.5">
                    <Link href={`/admin/cartas/${it.card.id}`} className="block truncate text-sm font-medium hover:text-gold" title={it.card.name}>
                      {it.card.name}
                      {it.quantity > 1 && <span className="text-muted"> ×{it.quantity}</span>}
                    </Link>
                    <div className="num text-xs text-muted">{it.card.numberRaw}</div>
                    <div className="mt-1 text-xs">
                      {it.allocatedCents != null ? (
                        <span className="text-muted">
                          {single ? "Pago" : "Pago aprox."} <span className="num font-semibold text-text">{brl(it.allocatedCents)}</span>
                        </span>
                      ) : (
                        <span className="text-muted">Pago: —</span>
                      )}
                    </div>
                  </div>
                </>
              ) : (
                <div className="grid aspect-[63/88] place-items-center rounded-xl border border-dashed border-line p-3 text-center text-xs text-muted">
                  {it.rawText ?? "Item não identificado"}
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </article>
  );
}
