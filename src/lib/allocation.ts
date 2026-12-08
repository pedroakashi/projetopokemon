// Rateio do preço pago de um combo entre as cartas, proporcional ao valor de
// cada uma. Puro (sem banco): usado pelo script e testável isoladamente.
//
//   parte = pago × (valor do item ÷ soma dos valores)
// Arredonda para centavos; o ÚLTIMO item com valor > 0 recebe o ajuste para
// que a soma feche exatamente no total pago. Itens com valor 0 (ex.: cartas
// não identificadas) recebem 0. Se nenhum item tem valor, divide igualmente.

export function allocate(paidCents: number, weights: number[]): number[] {
  if (weights.length === 0) return [];
  const total = weights.reduce((s, w) => s + Math.max(0, w), 0);
  const ws = total > 0 ? weights.map((w) => Math.max(0, w)) : weights.map(() => 1);
  const sum = total > 0 ? total : ws.length;

  const parts = ws.map((w) => Math.round((paidCents * w) / sum));
  let last = -1;
  ws.forEach((w, i) => {
    if (w > 0) last = i;
  });
  const diff = paidCents - parts.reduce((s, p) => s + p, 0);
  parts[last] += diff;
  return parts;
}
