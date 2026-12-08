// Link da carta na Liga Pokémon. Se o link exato não foi salvo no admin,
// cai numa busca pelo nome da carta.
export function ligaHref(card: { ligaUrl: string | null; name: string }) {
  if (card.ligaUrl) return card.ligaUrl;
  return `https://www.ligapokemon.com.br/?view=cards/search&card=${encodeURIComponent(card.name)}`;
}
