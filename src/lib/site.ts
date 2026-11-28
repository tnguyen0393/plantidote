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

const QUESTION_FILE: Record<string, string> = {
  q_light: "q01",
  q_time: "q02",
  q_travel: "q03",
  q_pets: "q04",
  q_kids: "q05",
  q_place: "q06",
  q_space: "q07",
  q_air: "q08",
  q_love: "q09",
  q_weekend: "q10",
};

export function answerImage(questionId: string, answerId: string): string {
  const qn = QUESTION_FILE[questionId];
  const slug = answerId.replace(/^a_/, "").replaceAll("_", "-");
  return `/art/answers/answer_${qn}_${slug}.png`;
}
