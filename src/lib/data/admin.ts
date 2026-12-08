// Consultas da área privada. Cada função exportada exige login (requireAdmin),
// para que nenhuma página esqueça a verificação.
import "server-only";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { currentPrice } from "@/lib/pricing";
import { ligaHref } from "@/lib/liga";

const priceSelect = { select: { valueCents: true, source: true, fetchedAt: true } } as const;

/** Resumo + combos (cada compra com as cartas, o rateio e o valor de hoje). */
export async function getPainel() {
  await requireAdmin();
  const [lots, cardStatus] = await Promise.all([
    db.purchase.findMany({
      include: {
        items: {
          include: {
            card: {
              select: {
                id: true,
                name: true,
                numberRaw: true,
                language: true,
                imageUrl: true,
                customImagePath: true,
                imageIsIllustrative: true,
                ligaUrl: true,
                prices: priceSelect,
              },
            },
          },
          orderBy: { id: "asc" },
        },
      },
      orderBy: [{ purchaseDate: "desc" }, { sourceLine: "asc" }],
    }),
    db.card.groupBy({ by: ["status"], _count: true }),
  ]);

  const combos = lots.map((l) => {
    const items = l.items.map((it) => {
      const unit = it.card ? currentPrice(it.card.prices)?.valueCents ?? null : null;
      return {
        id: it.id,
        quantity: it.quantity,
        rawText: it.rawText,
        allocatedCents: it.allocatedCents,
        valueCents: unit != null ? unit * it.quantity : null,
        card: it.card
          ? {
              id: it.card.id,
              name: it.card.name,
              numberRaw: it.card.numberRaw,
              language: it.card.language,
              image: it.card.customImagePath ?? it.card.imageUrl,
              illustrative: !it.card.customImagePath && it.card.imageIsIllustrative,
              liga: ligaHref(it.card),
            }
          : null,
      };
    });
    const missingValue = items.some((i) => i.card && i.valueCents == null);
    const valueCents = missingValue ? null : items.reduce((s, i) => s + (i.valueCents ?? 0), 0);
    return {
      id: l.id,
      date: l.purchaseDate,
      paidCents: l.paidTotalCents,
      valueCents,
      notes: l.notes,
      sourceLine: l.sourceLine,
      items,
      copies: items.reduce((s, i) => s + i.quantity, 0),
    };
  });

  const paid = combos.reduce((s, c) => s + c.paidCents, 0);
  const value = combos.reduce((s, c) => s + (c.valueCents ?? 0), 0);
  const status = Object.fromEntries(cardStatus.map((s) => [s.status, s._count])) as Record<string, number>;

  return {
    combos,
    summary: {
      paid,
      value,
      profit: value - paid,
      copies: combos.reduce((s, c) => s + c.copies, 0),
      cards: Object.values(status).reduce((a, b) => a + b, 0),
      combosWithoutValue: combos.filter((c) => c.valueCents == null).length,
      pending: status.PENDENTE ?? 0,
      notFound: status.NAO_ENCONTRADA ?? 0,
    },
  };
}

export async function getCardsList() {
  await requireAdmin();
  const cards = await db.card.findMany({
    include: {
      purchaseItems: { select: { quantity: true, allocatedCents: true } },
      prices: priceSelect,
    },
    orderBy: [{ name: "asc" }, { numberRaw: "asc" }],
  });
  return cards.map((c) => ({
    id: c.id,
    name: c.name,
    numberRaw: c.numberRaw,
    language: c.language,
    setName: c.setName,
    status: c.status,
    image: c.customImagePath ?? c.imageUrl,
    illustrative: !c.customImagePath && c.imageIsIllustrative,
    liga: ligaHref(c),
    quantity: c.purchaseItems.reduce((s, i) => s + i.quantity, 0),
    paidCents: c.purchaseItems.every((i) => i.allocatedCents != null)
      ? c.purchaseItems.reduce((s, i) => s + (i.allocatedCents ?? 0), 0)
      : null,
    price: currentPrice(c.prices),
  }));
}

export async function getCardDetail(id: string) {
  await requireAdmin();
  const card = await db.card.findUnique({
    where: { id },
    include: {
      candidates: true,
      prices: { orderBy: { fetchedAt: "desc" } },
      purchaseItems: {
        include: {
          purchase: {
            select: {
              id: true,
              purchaseDate: true,
              paidTotalCents: true,
              _count: { select: { items: true } },
            },
          },
        },
      },
    },
  });
  if (!card) return null;
  return { ...card, current: currentPrice(card.prices), liga: ligaHref(card) };
}

/** Coleções já usadas (para sugerir no cadastro/edição), uma por nome. */
export async function getCollections() {
  await requireAdmin();
  const rows = await db.card.groupBy({
    by: ["setName", "setCode"],
    where: { setName: { not: null } },
    _count: true,
    orderBy: { setName: "asc" },
  });
  const byName = new Map<string, { name: string; code: string | null; count: number }>();
  for (const r of rows) {
    const g = byName.get(r.setName!);
    // Mais de um código com o mesmo nome (ex.: duas coleções japonesas = uma brasileira): sem código sugerido.
    if (g) Object.assign(g, { count: g.count + r._count, code: g.code === r.setCode ? g.code : null });
    else byName.set(r.setName!, { name: r.setName!, code: r.setCode, count: r._count });
  }
  return [...byName.values()];
}

export type CatalogAdminInfo = { paidCents: number | null; ligaCents: number | null; askingCents: number | null };

/** Para o catálogo visto pelo administrador: pago, Liga e preço pedido de cada carta. */
export async function getCatalogAdminData(): Promise<Record<string, CatalogAdminInfo>> {
  await requireAdmin();
  const cards = await db.card.findMany({
    select: {
      id: true,
      askingCents: true,
      purchaseItems: { select: { allocatedCents: true } },
      prices: priceSelect,
    },
  });
  return Object.fromEntries(
    cards.map((c) => [
      c.id,
      {
        paidCents: c.purchaseItems.length && c.purchaseItems.every((i) => i.allocatedCents != null)
          ? c.purchaseItems.reduce((s, i) => s + (i.allocatedCents ?? 0), 0)
          : null,
        ligaCents: currentPrice(c.prices)?.valueCents ?? null,
        askingCents: c.askingCents,
      },
    ]),
  );
}

/** Coleções para a página de renomear: nome (null = sem coleção), códigos e quantas cartas. */
export async function getCollectionsAdmin() {
  await requireAdmin();
  const rows = await db.card.groupBy({ by: ["setName", "setCode"], _count: true });
  const byName = new Map<string | null, { name: string | null; codes: string[]; count: number }>();
  for (const r of rows) {
    const g = byName.get(r.setName) ?? { name: r.setName, codes: [], count: 0 };
    g.count += r._count;
    if (r.setCode && !g.codes.includes(r.setCode)) g.codes.push(r.setCode);
    byName.set(r.setName, g);
  }
  return [...byName.values()].sort((a, b) => (a.name == null ? 1 : b.name == null ? -1 : a.name.localeCompare(b.name, "pt")));
}
