type ArtRow = {
  id?: string;
  art_alt?: string;
};

/**
 * Character image alt. Prefer art_alt on the art-types row for this type id
 * once the art file provides it. Otherwise use the spec character.alt.
 * The older person-scene character_alt field is not a source.
 */
export function characterAlt(typeId: string, artRows: readonly ArtRow[], specAlt: string): string {
  const fromArt = artRows.find((row) => row.id === typeId)?.art_alt;
  if (typeof fromArt === "string" && fromArt.trim()) return fromArt;
  return specAlt;
}
