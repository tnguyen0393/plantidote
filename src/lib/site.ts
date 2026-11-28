/** Placeholder until a domain is confirmed. Override with NEXT_PUBLIC_SITE_URL at build time. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://plantidote.pages.dev"
).replace(/\/$/, "");

export const SITE_NAME = "Plantidote";

/** Spec hook. Not rewritten marketing copy. */
export const SITE_HOOK =
  "A fun 'which plant are you' personality result plus practical indoor plant picks, each labeled easy, moderate or challenging.";

export const TYPE_SLUGS: Record<string, string> = {
  low_key_legend: "low-key-legend",
  jungle_romantic: "jungle-romantic",
  sun_worshipper: "sun-worshipper",
  cozy_homebody: "cozy-homebody",
  tiny_curator: "tiny-curator",
  doting_parent: "helicopter-plant-parent",
};

export function slugForType(id: string): string {
  const slug = TYPE_SLUGS[id];
  if (!slug) throw new Error(`unknown type ${id}`);
  return slug;
}

export function typeIdForSlug(slug: string): string | undefined {
  return Object.entries(TYPE_SLUGS).find(([, value]) => value === slug)?.[0];
}

export function characterSrc(slug: string): string {
  return `/art/characters/char_${slug}.png`;
}

export function isLiveType(type: { id: string; live?: boolean }): boolean {
  return type.live !== false && Object.prototype.hasOwnProperty.call(TYPE_SLUGS, type.id);
}
