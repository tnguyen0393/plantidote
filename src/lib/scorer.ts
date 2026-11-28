/**
 * Faithful port of reference/python/scorer.py (quiz spec v3).
 * Do not "fix" behavior that disagrees with the spec markdown; the Python
 * reference wins and those gaps are documented in the PR.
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
  pet_safety?: { cats?: string | null; dogs?: string | null } | null;
  human_safety?: { humans?: string | null } | null;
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

export type UnlockHint = { filter: string; would_unlock: number };

export type ScoreResult = {
  result_type: string;
  type_weights: Record<string, number>;
  combined_hard_constraints: HardConstraints;
  eligible_count: number;
  status: "ok" | "tough_room_partial" | "tough_room_empty";
  top_plants: string[];
  scores: Record<string, number>;
  unlock_hints: UnlockHint[];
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

  const top = ranked.slice(0, RESULT_SET_SIZE).map((row) => row.p.id);
  let hints: UnlockHint[] = [];
  if (status === "tough_room_empty" && mode === "production") {
    const order = ["light", "care_level", "travel", "space", "indoor_only"];
    for (const filter of order) {
      let wouldUnlock = 0;
      for (const raw of plants) {
        const reasons = failReasons(raw, hc, mode);
        if (reasons.length === 1 && reasons[0] === filter) wouldUnlock += 1;
      }
      if (wouldUnlock) hints.push({ filter, would_unlock: wouldUnlock });
    }
    hints = hints
      .sort(
        (a, b) =>
          b.would_unlock - a.would_unlock || order.indexOf(a.filter) - order.indexOf(b.filter),
      )
      .slice(0, 2);
  }

  const scores: Record<string, number> = {};
  for (const row of ranked) scores[row.p.id] = row.score;

  return {
    result_type: rtype,
    type_weights: tw,
    combined_hard_constraints: hc,
    eligible_count: n,
    status,
    top_plants: top,
    scores,
    unlock_hints: hints,
    long_absence_tip: Boolean(hc.long_absence_tip),
    long_absence_tip_message: hc.long_absence_tip
      ? "You'll be gone a while. Even a low-water plant will do better with a self-watering pot or a sitter."
      : null,
    mode,
  };
}
