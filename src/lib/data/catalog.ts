// Dados do catálogo PÚBLICO. Não expõe nada de compras (preço pago, combos).
import "server-only";
import { cacheLife } from "next/cache";
import { db } from "@/lib/db";
import { currentPrice } from "@/lib/pricing";
import { ligaHref } from "@/lib/liga";

export type CatalogCard = Awaited<ReturnType<typeof getCatalog>>["cards"][number];

export async function getCatalog() {
  const cards = await db.card.findMany({
    select: {
      id: true,
      name: true,
      numberRaw: true,
      number: true,
      language: true,
      setCode: true,
      setName: true,
      imageUrl: true,
      customImagePath: true,
      imageIsIllustrative: true,
      ligaUrl: true,
      askingCents: true,
      purchaseItems: { select: { quantity: true } },
      prices: { select: { valueCents: true, source: true, fetchedAt: true } },
    },
  });

  const list = cards
    .map((c) => {
      const price = currentPrice(c.prices);
      return {
        id: c.id,
        name: c.name,
        numberRaw: c.numberRaw,
        number: c.number ? parseInt(c.number, 10) : 0,
        language: c.language,
        setCode: c.setCode,
        setName: c.setName,
        image: c.customImagePath ?? c.imageUrl,
        illustrative: !c.customImagePath && c.imageIsIllustrative,
        liga: ligaHref(c),
        quantity: c.purchaseItems.reduce((s, i) => s + i.quantity, 0),
        // Preço mostrado: o que eu peço (anúncio); sem ele, o valor atual da Liga.
        valueCents: c.askingCents ?? price?.valueCents ?? null,
      };
    })
    .filter((c) => c.quantity > 0);

  return { cards: list };
}

/** Algumas imagens para o fundo da tela de login. */
export async function getShowcaseImages(limit = 6) {
  "use cache";
  cacheLife("days");
  const cards = await db.card.findMany({
    where: { imageUrl: { not: null }, imageIsIllustrative: false },
    select: { imageUrl: true },
    take: limit,
    orderBy: { numberRaw: "desc" },
  });
  return cards.map((c) => c.imageUrl!);
}
