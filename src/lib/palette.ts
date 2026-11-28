import artTypes from "@/data/art-types.json";

/** Brand colors plus Ink Soft from the art palette (off-white 25% + black 75%). */
export const OFF = "#F3F6ED";
export const INK = "#000000";
export const BLUE = "#1A38CE";
export const LIME = "#E1ED63";
export const LAVENDER = "#D4B6FF";
export const INK_SOFT = "#3D3E3B";

export type Accent = {
  name: string;
  fill: string;
  dark: string;
  tint: string;
};

type ArtType = {
  id: string;
  name: string;
  prop: string;
  accent: Accent;
};

const bySlug = artTypes as Record<string, ArtType>;

export function accentForSlug(slug: string): Accent {
  const row = bySlug[slug];
  if (!row) throw new Error(`unknown art type ${slug}`);
  return row.accent;
}

export function artTypeSlugs(): string[] {
  return Object.keys(bySlug);
}
