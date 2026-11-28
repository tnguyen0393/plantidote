/**
 * Faithful port of reference/python/scorer.py (quiz spec v3.1).
 * humidity_adjust compares plant humidity to the room. It is not water_need.
 * A plant two steps more humid than the room scores -2. A drier plant is not penalized.
 */

export const CARE_ORDER: Record<string, number> = {
  easy: 0,
  moderate: 1,
  challenging: 2,
};

export const SIZE = ["small", "medium", "large"] as const;

export const HUM_ORDER: Record<string, number> = {
  low: 0,
  average: 1,
  high: 2,
};

const TAG_VOCAB = [
  "low_maintenance",
  "forgiving_of_neglect",
  "low_light_tolerant",
  "sun_lover",
  "humidity_lover",
  "pet_friendly",
  "statement_size",
  "compact",
  "outdoor_gardener",
  "trailing",
  "flowering",
  "lush",
  "sculptural",
  "attention_lover",
] as const;

const MATCHING_TAGS = new Set<string>(
  TAG_VOCAB.filter((t) => t !== "pet_friendly" && t !== "outdoor_gardener"),
);

const LIGHT_TOKENS = [
  "low",
  "medium",
  "bright_indirect",
  "partial_shade",
  "full_sun",
];

/** Sorted at use time, matching Python's sorted(set). */
export const USER_LIGHT: Record<string, string[]> = {
  a_light_cave: ["low"],
  a_light_soft: ["low", "medium", "partial_shade"],
  a_light_bright: ["low", "medium", "bright_indirect", "partial_shade"],
  a_light_direct: [...LIGHT_TOKENS],
};

const TYPE_BONUS = 2;
const EASY_BONUS = 2;
export const RESULT_SET_SIZE = 5;

const LAUNCH_INDOOR = new Set(["indoor", "both"]);

export type Mode = "production" | "projected";

export type PlantRecord = {
  id: string;
  light?: string[] | null;
  care_level?: string | null;
  water_need?: string | null;
  _projected_water_need?: string | null;
  pet_safety?: {
    cats?: string | null;
    dogs?: string | null;
    /** Optional. `sourced` or `fail_closed_default`. Not a scoring input. */
    cats_basis?: "sourced" | "fail_closed_default" | null;
    dogs_basis?: "sourced" | "fail_closed_default" | null;
  } | null;
  human_safety?: {
    humans?: string | null;
    /** Optional. `sourced` or `fail_closed_default`. Not a scoring input. */
    basis?: "sourced" | "fail_closed_default" | null;
  } | null;
  indoor_outdoor?: string | null;
  space_class?: string | null;
  humidity?: string | null;
  personality_tags?: string[] | null;
  mature_size?: { height_in_max?: number | null } | null;
};

export type AnswerRecord = {
  id: string;
  hard_constraints?: Record<string, unknown>;
  type_weights?: Record<string, number>;
  tag_weights?: Record<string, number>;
  profile?: { user_humidity?: string | null } | null;
};

export type TypeRecord = {
  id: string;
  plant_tags: string[];
};

export type HardConstraints = {
  user_light: string | null;
  allowed_care_levels: string[];
  allowed_water_needs: string[];
  long_absence_tip: boolean;
  requires_non_toxic_cats: boolean;
  requires_non_toxic_dogs: boolean;
  requires_non_toxic_humans: boolean;
  max_size: string;
  exclude_challenging: boolean;
  indoor_only: boolean;
  provided_light: string[];
};

export const UNLOCK_FILTER_ORDER = ["light", "care_level", "travel", "space"] as const;
export const UNLOCK_HINT_MAX = 2;
export const CHECK_BACK_LINE = "Check back — we're adding plants.";
export const LONG_ABSENCE_TIP_MESSAGE =
  "You'll be gone a while. Even a low-water plant will do better with a self-watering pot or a sitter.";

export const PLAIN_WORDS: Record<string, string> = {
  light: "your place doesn't get much light",
  care_level: "you're looking for something very low-maintenance",
  travel: "you're away from home a lot",
  space: "you're working with a small space",
  pets: "you have a pet who might nibble",
  kids: "kids (including visitors) might be around the plants",
  indoor_only: "we're matching indoor houseplants only",
};

type CountForms = { singular: string; plural: string };

export const UNLOCK_TIP_TEMPLATES: Record<string, CountForms> = {
  light: {
    singular:
      "A grow light or a brighter spot would open up {would_unlock} plant that already meets your other must-haves.",
    plural:
      "A grow light or a brighter spot would open up {would_unlock} plants that already meet your other must-haves.",
  },
  care_level: {
    singular:
      "A little more weekly care time would open up {would_unlock} plant that already meets your other must-haves.",
    plural:
      "A little more weekly care time would open up {would_unlock} plants that already meet your other must-haves.",
  },
  travel: {
    singular:
      "A self-watering pot would open up {would_unlock} plant that already meets your other must-haves.",
    plural:
      "A self-watering pot would open up {would_unlock} plants that already meet your other must-haves.",
  },
  space: {
    singular:
      "A bit more room would open up {would_unlock} plant that already meets your other must-haves.",
    plural:
      "A bit more room would open up {would_unlock} plants that already meet your other must-haves.",
  },
};

export const ELIGIBLE_COUNT_TEMPLATES: Record<string, CountForms> = {
  only_n_handle_setup: {
    singular: "Only {eligible_count} plant on our list can safely handle this setup",
    plural: "Only {eligible_count} plants on our list can safely handle this setup",
  },
  we_found_n_keep_up: {
    singular: "We found {eligible_count} plant that can safely keep up with how often you're away.",
    plural: "We found {eligible_count} plants that can safely keep up with how often you're away.",
  },
  only_n_pet_friendly: {
    singular:
      "Only {eligible_count} plant is safely pet-friendly for this home, and we're not going to pad the list.",
    plural:
      "Only {eligible_count} plants are safely pet-friendly for this home, and we're not going to pad the list.",
  },
};

export function numberForm(n: number): "singular" | "plural" {
  return n === 1 ? "singular" : "plural";
}

export function renderTemplate(forms: CountForms, n: number, values: Record<string, number>): string {
  let text = forms[numberForm(n)];
  for (const [key, value] of Object.entries(values)) text = text.replaceAll(`{${key}}`, String(value));
  return text;
}

export function renderUnlockTip(filterId: string, wouldUnlock: number): string {
  return renderTemplate(UNLOCK_TIP_TEMPLATES[filterId], wouldUnlock, { would_unlock: wouldUnlock });
}

export type UnlockHint = { filter: string; would_unlock: number; tip_plain_words: string };

export type LimitingConstraint = {
  id: string;
  excluded_count: number;
  plain_words: string;
};

export type ScoreResult = {
  result_type: string;
  type_weights: Record<string, number>;
  combined_hard_constraints: HardConstraints;
  eligible_count: number;
  status: "ok" | "tough_room_partial" | "tough_room_empty";
  top_plants: string[];
  plants: string[];
  scores: Record<string, number>;
  unlock_hints: UnlockHint[];
  limiting_constraints: LimitingConstraint[];
  long_absence_tip: boolean;
  long_absence_tip_message: string | null;
  mode: Mode;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function combine(
  answers: AnswerRecord[],
  typeOrder: string[],
): {
  hc: HardConstraints;
  tw: Record<string, number>;
  tags: Record<string, number>;
  hum: string | null;
  rtype: string;
} {
  const hc: HardConstraints = {
    user_light: null,
    allowed_care_levels: ["easy", "moderate"],
    allowed_water_needs: ["low", "medium", "high"],
    long_absence_tip: false,
    requires_non_toxic_cats: false,
    requires_non_toxic_dogs: false,
    requires_non_toxic_humans: false,
    max_size: "large",
    exclude_challenging: true,
    indoor_only: true,
    provided_light: [],
  };
  const tw: Record<string, number> = {};
  for (const t of typeOrder) tw[t] = 0;
  const tags: Record<string, number> = {};
  let hum: string | null = null;
  let lightId: string | null = null;

  for (const a of answers) {
    const h = a.hard_constraints ?? {};
    if ("user_light" in h) hc.user_light = h.user_light as string;
    if ("allowed_care_levels" in h && Array.isArray(h.allowed_care_levels)) {
      hc.allowed_care_levels = (h.allowed_care_levels as string[]).filter(
        (c) => c !== "challenging",
      );
    }
    if ("allowed_water_needs" in h && Array.isArray(h.allowed_water_needs)) {
      const allow = new Set(h.allowed_water_needs as string[]);
      hc.allowed_water_needs = hc.allowed_water_needs.filter((n) => allow.has(n));
    }
    if (h.long_absence_tip) hc.long_absence_tip = true;
    for (const b of [
      "requires_non_toxic_cats",
      "requires_non_toxic_dogs",
      "requires_non_toxic_humans",
    ] as const) {
      hc[b] = hc[b] || Boolean(h[b]);
    }
    if ("max_size" in h && typeof h.max_size === "string") {
      const next = SIZE.indexOf(h.max_size as (typeof SIZE)[number]);
      const cur = SIZE.indexOf(hc.max_size as (typeof SIZE)[number]);
      if (next !== -1 && cur !== -1 && next < cur) hc.max_size = h.max_size;
    }
    for (const [k, v] of Object.entries(a.type_weights ?? {})) {
      if (!(k in tw)) throw new Error(`unknown type weight ${k}`);
      tw[k] += v;
    }
    for (const [k, v] of Object.entries(a.tag_weights ?? {})) {
      tags[k] = (tags[k] ?? 0) + v;
    }
    if (a.profile && Object.prototype.hasOwnProperty.call(a.profile, "user_humidity")) {
      hum = a.profile.user_humidity ?? null;
    }
    if (a.id.startsWith("a_light_")) lightId = a.id;
  }

  const lights = USER_LIGHT[lightId ?? ""];
  if (!lights) {
    throw new Error(`no user light for answer ${lightId}`);
  }
  hc.provided_light = [...lights].sort();

  let rtype = typeOrder[0];
  for (const t of typeOrder) {
    if (tw[t] > tw[rtype]) rtype = t;
  }
  return { hc, tw, tags, hum, rtype };
}

export function failReasons(
  plant: PlantRecord,
  hc: HardConstraints,
  mode: Mode,
): string[] {
  const reasons: string[] = [];
  const io = plant.indoor_outdoor ?? null;
  // Literal port: "both" stays eligible. See PR notes.
  if (!LAUNCH_INDOOR.has(io ?? "") && io !== "indoor") reasons.push("indoor_only");
  if (io === "outdoor" && !reasons.includes("indoor_only")) reasons.push("indoor_only");

  const lights = plant.light ?? [];
  const provided = new Set(hc.provided_light);
  if (lights.length === 0 || !lights.some((token) => provided.has(token))) {
    reasons.push("light");
  }

  const cl = plant.care_level ?? null;
  if (cl === null || cl === "challenging" || !hc.allowed_care_levels.includes(cl)) {
    reasons.push("care_level");
  }

  const need = plant.water_need || plant._projected_water_need || null;
  const allowed = hc.allowed_water_needs?.length
    ? hc.allowed_water_needs
    : ["low", "medium", "high"];
  const travelIsRestricted =
    new Set(allowed).size !== 3 ||
    !["low", "medium", "high"].every((n) => allowed.includes(n));
  if (need === "low" || need === "medium" || need === "high") {
    if (!allowed.includes(need)) reasons.push("travel");
  } else if (mode === "production") {
    reasons.push("travel");
  } else if (travelIsRestricted) {
    reasons.push("travel");
  }

  const ps = plant.pet_safety;
  const psDict = isRecord(ps) ? ps : null;
  const animalKnown = (kind: "cats" | "dogs") =>
    psDict !== null && (psDict[kind] === "toxic" || psDict[kind] === "non_toxic");
  const animalOk = (kind: "cats" | "dogs") => psDict !== null && psDict[kind] === "non_toxic";
  if (!animalKnown("cats") || !animalKnown("dogs")) reasons.push("pets");
  else if (hc.requires_non_toxic_cats && !animalOk("cats")) reasons.push("pets");
  else if (hc.requires_non_toxic_dogs && !animalOk("dogs")) reasons.push("pets");

  if (hc.requires_non_toxic_humans) {
    const hs = plant.human_safety;
    if (isRecord(hs) && "humans" in hs) {
      if (hs.humans !== "non_toxic") reasons.push("kids");
    } else if (mode === "production") {
      reasons.push("kids");
    }
  }

  let space = plant.space_class ?? null;
  if (!SIZE.includes(space as (typeof SIZE)[number]) && mode === "projected") {
    const hmax = plant.mature_size?.height_in_max;
    if (typeof hmax !== "number") space = null;
    else if (hmax <= 24) space = "small";
    else if (hmax <= 48) space = "medium";
    else space = "large";
  }
  if (
    !SIZE.includes(space as (typeof SIZE)[number]) ||
    SIZE.indexOf(space as (typeof SIZE)[number]) >
      SIZE.indexOf(hc.max_size as (typeof SIZE)[number])
  ) {
    reasons.push("space");
  }
  return reasons;
}

export function softScore(
  plant: PlantRecord,
  tags: Record<string, number>,
  rtype: string,
  hum: string | null,
  types: TypeRecord[],
): number {
  const ptags = (plant.personality_tags ?? []).filter((t) => MATCHING_TAGS.has(t));
  let s = 0;
  for (const t of ptags) s += tags[t] ?? 0;
  const typeTags = types.find((t) => t.id === rtype)?.plant_tags ?? [];
  const have = new Set(ptags);
  let overlap = 0;
  for (const t of typeTags) if (have.has(t)) overlap += 1;
  s += TYPE_BONUS * overlap;
  if (hum !== null && plant.humidity != null && plant.humidity in HUM_ORDER && hum in HUM_ORDER) {
    const d = HUM_ORDER[plant.humidity] - HUM_ORDER[hum];
    s += d === 0 ? 1 : d >= 2 ? -2 : 0;
  }
  if (plant.care_level === "easy") s += EASY_BONUS;
  return s;
}

function heightOf(plant: PlantRecord): number {
  const h = plant.mature_size?.height_in_max;
  return h ? h : 1_000_000_000;
}

function careIndex(plant: PlantRecord): number {
  const cl = plant.care_level;
  return cl != null && cl in CARE_ORDER ? CARE_ORDER[cl] : 99;
}

export function score(
  answerIds: string[],
  plants: PlantRecord[],
  mode: Mode,
  answerMap: Record<string, AnswerRecord>,
  types: TypeRecord[],
): ScoreResult {
  const typeOrder = types.map((t) => t.id);
  const answers = answerIds.map((id) => {
    const answer = answerMap[id];
    if (!answer) throw new Error(`unknown answer ${id}`);
    return answer;
  });
  const { hc, tw, tags, hum, rtype } = combine(answers, typeOrder);
  const pool: PlantRecord[] = [];
  for (const raw of plants) {
    if (failReasons(raw, hc, mode).length === 0) pool.push(raw);
  }
  const n = pool.length;
  const status = n >= RESULT_SET_SIZE ? "ok" : n > 0 ? "tough_room_partial" : "tough_room_empty";

  const ranked = pool
    .map((p) => ({ p, score: softScore(p, tags, rtype, hum, types) }))
    .sort((a, b) => {
      if (status === "ok" && a.score !== b.score) return b.score - a.score;
      const care = careIndex(a.p) - careIndex(b.p);
      if (care) return care;
      const height = heightOf(a.p) - heightOf(b.p);
      if (height) return height;
      if (a.p.id < b.p.id) return -1;
      if (a.p.id > b.p.id) return 1;
      return 0;
    });

  const shown = ranked.slice(0, RESULT_SET_SIZE).map((row) => row.p.id);
  const hints = status === "ok" ? [] : computeUnlockHints(plants, hc, mode);
  const scores: Record<string, number> = {};
  for (const row of ranked) scores[row.p.id] = row.score;

  return {
    result_type: rtype,
    type_weights: tw,
    combined_hard_constraints: hc,
    eligible_count: n,
    status,
    top_plants: shown,
    plants: shown,
    scores,
    unlock_hints: hints,
    limiting_constraints: computeLimitingConstraints(plants, hc, mode),
    long_absence_tip: Boolean(hc.long_absence_tip),
    long_absence_tip_message: hc.long_absence_tip ? LONG_ABSENCE_TIP_MESSAGE : null,
    mode,
  };
}

export function computeUnlockHints(
  plants: PlantRecord[],
  hc: HardConstraints,
  mode: Mode,
): UnlockHint[] {
  const hints: UnlockHint[] = [];
  for (const filter of UNLOCK_FILTER_ORDER) {
    let wouldUnlock = 0;
    for (const raw of plants) {
      const reasons = failReasons(raw, hc, mode);
      if (reasons.length === 1 && reasons[0] === filter) wouldUnlock += 1;
    }
    if (wouldUnlock) {
      hints.push({
        filter,
        would_unlock: wouldUnlock,
        tip_plain_words: renderUnlockTip(filter, wouldUnlock),
      });
    }
  }
  return hints
    .sort(
      (a, b) =>
        b.would_unlock - a.would_unlock ||
        UNLOCK_FILTER_ORDER.indexOf(a.filter as (typeof UNLOCK_FILTER_ORDER)[number]) -
          UNLOCK_FILTER_ORDER.indexOf(b.filter as (typeof UNLOCK_FILTER_ORDER)[number]),
    )
    .slice(0, UNLOCK_HINT_MAX);
}

export function computeLimitingConstraints(
  plants: PlantRecord[],
  hc: HardConstraints,
  mode: Mode,
): LimitingConstraint[] {
  const counts = new Map<string, number>();
  for (const raw of plants) {
    for (const reason of failReasons(raw, hc, mode)) {
      counts.set(reason, (counts.get(reason) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([, excluded]) => excluded > 0)
    .map(([id, excluded_count]) => ({
      id,
      excluded_count,
      plain_words: PLAIN_WORDS[id],
    }))
    .sort((a, b) => b.excluded_count - a.excluded_count || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}
