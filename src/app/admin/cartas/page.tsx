import Link from "next/link";
import { getCardsList } from "@/lib/data/admin";
import { CardImage } from "@/components/card-image";
import { Icon } from "@/components/icons";
import { brl, STATUS_LABEL } from "@/lib/format";
import { btn } from "@/components/ui";

const STATUS_STYLE = {
  OK: "",
  PENDENTE: "bg-gold/15 text-gold",
  NAO_ENCONTRADA: "bg-loss-bg text-loss",
} as const;

const FILTERS = [
  { key: "", label: "Todas" },
  { key: "status=PENDENTE", label: "Pendentes" },
  { key: "status=NAO_ENCONTRADA", label: "Sem dados TCGdex" },
  { key: "sem=preco", label: "Sem preço" },
];

export default async function CardsPage({ searchParams }: PageProps<"/admin/cartas">) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const noPrice = sp.sem === "preco";
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const activeKey = status ? `status=${status}` : noPrice ? "sem=preco" : "";

  const all = await getCardsList();
  const cards = all.filter(
    (c) =>
      (!status || c.status === status) &&
      (!noPrice || !c.price) &&
      (!q || `${c.name} ${c.numberRaw} ${c.setName ?? ""}`.toLowerCase().includes(q)),
  );

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">Cartas</h1>
          <p className="mt-1 text-sm text-muted">
            {cards.length} de {all.length} · clique no nome para editar, na foto para abrir na Liga
          </p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 sm:w-auto">
        <Link href="/admin/cartas/nova" className={btn.primary + " h-11 px-4"}>
          <span aria-hidden className="text-lg leading-none">+</span> Nova carta
        </Link>
        <form className="relative flex-1 sm:w-72 sm:flex-none">
          {status && <input type="hidden" name="status" value={status} />}
          <Icon name="search" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
          <input
            name="q"
            defaultValue={q}
            placeholder="Buscar…"
            className="h-11 w-full rounded-xl border border-line bg-surface pr-3 pl-10 text-sm placeholder:text-muted/70 focus:border-gold/60 focus:outline-none"
          />
        </form>
        </div>
      </header>

      <nav className="flex flex-wrap gap-2 text-sm" aria-label="Filtros">
        {FILTERS.map((f) => (
          <Link
            key={f.key}
            href={f.key ? `/admin/cartas?${f.key}` : "/admin/cartas"}
            aria-current={activeKey === f.key ? "page" : undefined}
            className={`rounded-full border px-3.5 py-1.5 transition-colors duration-200 ${
              activeKey === f.key ? "border-gold bg-gold font-semibold text-gold-ink" : "border-line text-muted hover:border-line-strong hover:text-text"
            }`}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      {cards.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line p-10 text-center text-muted">Nada por aqui.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {cards.map((c) => (
            <li key={c.id}>
              <CardImage
                src={c.image}
                name={c.name}
                numberRaw={c.numberRaw}
                language={c.language}
                illustrative={c.illustrative}
                href={c.liga}
                sizes="(min-width:1280px) 200px, (min-width:768px) 22vw, 46vw"
              />
              <div className="mt-3 px-0.5">
                <Link href={`/admin/cartas/${c.id}`} className="block truncate text-sm font-medium hover:text-gold" title={c.name}>
                  {c.name}
                  {c.quantity > 1 && <span className="text-muted"> ×{c.quantity}</span>}
                </Link>
                <div className="num truncate text-xs text-muted">{c.numberRaw}</div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="num text-[15px] font-semibold text-gold">{c.price ? brl(c.price.valueCents) : <span className="text-sm font-normal text-muted">sem preço</span>}</span>
                  {c.status !== "OK" && <span className={`rounded-full px-2 py-0.5 text-[11px] ${STATUS_STYLE[c.status]}`}>{STATUS_LABEL[c.status]}</span>}
                </div>
                {c.paidCents != null && (
                  <div className="num text-xs text-muted">
                    pago {c.quantity > 1 ? "(total) " : ""}aprox. {brl(c.paidCents)}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
