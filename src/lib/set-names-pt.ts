// Nome das coleções japonesas: nome original (em letras latinas) + entre
// parênteses a coleção brasileira equivalente (a que traz as mesmas cartas no Brasil).
// Ex.: M3 -> "Nihil Zero (Equilíbrio Perfeito)".
//
// É só o nome inicial: depois dá para renomear qualquer coleção em /admin/colecoes.
// Conferido em 07/12/2026 (TCGdex /pt/sets + Bulbapedia/PokéBeach).
export const SET_NAMES: Record<string, { jp: string; pt: string }> = {
  // Megaevolução
  M1L: { jp: "Mega Brave", pt: "Megaevolução" },
  M1S: { jp: "Mega Symphonia", pt: "Megaevolução" },
  M2: { jp: "Inferno X", pt: "Fogo Fantasmagórico" },
  M2a: { jp: "MEGA Dream ex", pt: "Heróis Excelsos" },
  M3: { jp: "Nihil Zero", pt: "Equilíbrio Perfeito" },
  M4: { jp: "Ninja Spinner", pt: "Caos Ascendente" },
  M5: { jp: "Abyss Eye", pt: "Escuridão Absoluta" },
  M6: { jp: "Storm Emeralda", pt: "Reinado Delta" },
  M6a: { jp: "30th Celebration", pt: "Celebração de 30 Anos" },
  // Escarlate e Violeta
  SV2D: { jp: "Clay Burst", pt: "Evoluções em Paldea" },
  SV2a: { jp: "Pokémon Card 151", pt: "Escarlate e Violeta 151" },
  SV3: { jp: "Ruler of the Black Flame", pt: "Obsidiana em Chamas" },
  SV5a: { jp: "Crimson Haze", pt: "Máscaras do Crepúsculo" },
  SV11B: { jp: "Black Bolt", pt: "Raio Preto" },
  // Espada e Escudo
  S9: { jp: "Star Birth", pt: "Astros Cintilantes" },
  S12a: { jp: "VSTAR Universe", pt: "Realeza Absoluta" },
};

/** "Nihil Zero (Equilíbrio Perfeito)" quando a coleção é conhecida; senão o nome recebido. */
export function setDisplayName(code: string | null | undefined, name: string | null | undefined) {
  const s = code ? SET_NAMES[code] : undefined;
  return s ? `${s.jp} (${s.pt})` : name || null;
}

/** Separa "Nihil Zero (Equilíbrio Perfeito)" em título e subtítulo. */
export function splitSetName(name: string): { main: string; sub: string | null } {
  const m = name.match(/^(.+?)\s*\(([^()]+)\)$/);
  return m ? { main: m[1], sub: m[2] } : { main: name, sub: null };
}
