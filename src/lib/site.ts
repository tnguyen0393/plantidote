import answerAlts from "../data/answers_alt.json" with { type: "json" };

/** Placeholder until a domain is confirmed. Override with NEXT_PUBLIC_SITE_URL at build time. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://plantidote.pages.dev"
).replace(/\/$/, "");

export const SITE_NAME = "Plantidote";

/** Homepage sentence and the default meta description. */
export const SITE_HOOK =
  "A fun 'which plant are you' personality result plus practical indoor plant picks that fit your personality, each labeled easy, moderate or challenging.";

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

export type AnswerArt = { file: string; alt: string };

/**
 * `answers_alt.json` is keyed by filename (`answer_q04_travel-never.png`).
 * The map key is the answer id (`a_travel_never`). The question number in the
 * filename is discarded so a later renumber does not change the lookup.
 */
function answerIdForFile(file: string): string {
  const stem = file.endsWith(".png") ? file.slice(0, -".png".length) : file;
  const slug = stem.slice(stem.indexOf("_", "answer".length + 1) + 1);
  return `a_${slug.replaceAll("-", "_")}`;
}

const artByAnswerId: Record<string, AnswerArt> = {};
for (const [file, alt] of Object.entries(answerAlts)) {
  const id = answerIdForFile(file);
  if (artByAnswerId[id]) throw new Error(`duplicate answer art ${id}`);
  artByAnswerId[id] = { file, alt };
}

export function answerArt(answerId: string): AnswerArt {
  const row = artByAnswerId[answerId];
  if (!row) throw new Error(`no art for answer ${answerId}`);
  return row;
}

export function answerImage(answerId: string): string {
  return `/art/answers/${answerArt(answerId).file}`;
}
