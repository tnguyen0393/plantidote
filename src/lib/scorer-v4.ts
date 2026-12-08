/**
 * Quiz spec v4.0.0 scorer.
 * Hard filters indoor, light, travel, pets, kids, and space call the unmodified
 * v3.1 failReasons in src/lib/scorer.ts. Care level is not a filter.
 */

import {
  CARE_ORDER,
  HUM_ORDER,
  LONG_ABSENCE_TIP_MESSAGE,
  PLAIN_WORDS,
  RESULT_SET_SIZE,
  combine,
  failReasons,
  renderUnlockTip,
  type AnswerRecord,
  type HardConstraints,
  type Mode,
  type PlantRecord,
  type TypeRecord,
} from "./scorer.ts";

export type { AnswerRecord };

export const CARE_LEVELS = ["easy", "moderate", "challenging"] as const;
export type CareLevel = (typeof CARE_LEVELS)[number];

const CARE_FIT: Record<number, number> = { [-2]: 0, [-1]: 1, 0: 2, 1: -1, 2: -3 };
const CARE_APPETITE_BY_TIME: Record<string, number> = {
  a_time_none: 0,
  a_time_some: 0,
  a_time_lots: 1,
  a_time_all: 2,
};
const EXPERIENCE_APPETITE_STEP: Record<string, number> = {
  a_exp_new: 0,
  a_exp_some: 0,
  a_exp_fussy: 1,
  a_exp_propagate: 1,
};

export const CARE_LABELS: Record<CareLevel, { label: string; badge: string; copy: string }> = {
  easy: {
    label: "Easy care",
    badge: "🟢",
    copy: "Shrugs off a missed watering. Low drama, high chill.",
  },
  moderate: {
    label: "Moderate care",
    badge: "🟡",
    copy: "Likes a routine and a little attention. Not needy, just notices.",
  },
  challenging: {
    label: "Challenging care",
    badge: "🔴",
    copy: "A project plant. Gorgeous payoff, but it notices when you slack.",
  },
};

const MATCHING_TAGS = new Set([
  "low_maintenance",
  "forgiving_of_neglect",
  "low_light_tolerant",
  "sun_lover",
  "humidity_lover",
  "statement_size",
  "compact",
  "trailing",
  "flowering",
  "lush",
  "sculptural",
  "attention_lover",
  "collector",
]);

const FILTER_ORDER = ["indoor_only", "light", "care_data", "travel", "pets", "kids", "space"] as const;
export const UNLOCK_FILTER_ORDER_V4 = ["light", "travel", "space"] as const;
const UNLOCK_HINT_MAX = 2;
const TYPE_AFFINITY = 3;
const ANSWER_TAG_CAP = 2;
const MAX_PER_FAMILY = 2;
const SIZE_ORDER: Record<string, number> = { small: 0, medium: 1, large: 2 };
const FALLBACK_WHILE_INACTIVE: Record<string, string> = {
  bloom_chaser: "sun_worshipper",
  plant_nerd: "doting_parent",
};

export type PlantRecordV4 = PlantRecord & { family?: string | null };

export type TypeRecordV4 = TypeRecord & {
  live?: boolean;
  fallback_while_inactive?: string | null;
};

export type ScoreCfg = {
  force_all_live?: boolean;
};

export type PickPayload = {
  id: string;
  care_level: CareLevel;
  care_label: string;
  care_badge: string;
  care_copy: string;
};

export type HardConstraintsV4 = HardConstraints & { care_appetite: CareLevel };

export type ScoreResultV4 = {
  result_type: string;
  type_weights: Record<string, number>;
  type_weights_raw: Record<string, number>;
  inactive_routes: Record<string, string>;
  combined_hard_constraints: HardConstraintsV4;
  eligible_count: number;
  status: "ok" | "tough_room_partial" | "tough_room_empty";
  top_plants: string[];
  plants: string[];
  picks: PickPayload[];
  scores: Record<string, number>;
  family_cap_relaxed: boolean;
  data_errors_excluded: string[];
  unlock_hints: { filter: string; would_unlock: number; tip_plain_words: string }[];
  limiting_constraints: { id: string; excluded_count: number; plain_words: string }[];
  long_absence_tip: boolean;
  long_absence_tip_message: string | null;
  mode: Mode;
};

function careValid(plant: PlantRecord): plant is PlantRecord & { care_level: CareLevel } {
  return plant.care_level === "easy" || plant.care_level === "moderate" || plant.care_level === "challenging";
}

export function failReasonsV4(plant: PlantRecord, hc: HardConstraints, mode: Mode): string[] {
  const hc3: HardConstraints = { ...hc, allowed_care_levels: ["easy", "moderate"] };
  const other = new Set(failReasons(plant, hc3, mode).filter((reason) => reason !== "care_level"));
  const bad = !careValid(plant);
  return FILTER_ORDER.filter((reason) => other.has(reason) || (reason === "care_data" && bad));
}

function liveIds(types: TypeRecordV4[], cfg: ScoreCfg): string[] {
  if (cfg.force_all_live) return types.map((type) => type.id);
  return types.filter((type) => type.live !== false).map((type) => type.id);
}

export function applyRouting(
  typeWeights: Record<string, number>,
  types: TypeRecordV4[],
  cfg: ScoreCfg = {},
): {
  type_weights: Record<string, number>;
  type_weights_raw: Record<string, number>;
  result_type: string;
  inactive_routes: Record<string, string>;
} {
  const raw = { ...typeWeights };
  const tw = { ...typeWeights };
  const order = types.map((type) => type.id);
  const live = liveIds(types, cfg);
  const routes: Record<string, string> = {};
  if (!cfg.force_all_live) {
    const by = new Map(types.map((type) => [type.id, type]));
    for (const tid of order) {
      if (live.includes(tid)) continue;
      const dest = by.get(tid)?.fallback_while_inactive || FALLBACK_WHILE_INACTIVE[tid];
      if (!dest) {
        tw[tid] = 0;
        continue;
      }
      tw[dest] = (tw[dest] ?? 0) + (tw[tid] ?? 0);
      tw[tid] = 0;
      routes[tid] = dest;
    }
  }
  let rtype = live[0];
  for (const tid of live) {
    const weight = tw[tid] ?? 0;
    const best = tw[rtype] ?? 0;
    if (weight > best || (weight === best && order.indexOf(tid) < order.indexOf(rtype))) rtype = tid;
  }
  return { type_weights: tw, type_weights_raw: raw, result_type: rtype, inactive_routes: routes };
}

export function combineV4(
  answers: AnswerRecord[],
  types: TypeRecordV4[],
  cfg: ScoreCfg = {},
): {
  hc: HardConstraintsV4;
  tw: Record<string, number>;
  tags: Record<string, number>;
  hum: string | null;
  rtype: string;
  raw: Record<string, number>;
  routes: Record<string, string>;
} {
  const base = combine(answers, types.map((type) => type.id));
  const time = answers.find((answer) => answer.id in CARE_APPETITE_BY_TIME);
  const experience = answers.find((answer) => answer.id in EXPERIENCE_APPETITE_STEP);
  const appetite = Math.min(
    2,
    (time ? CARE_APPETITE_BY_TIME[time.id] : 0) + (experience ? EXPERIENCE_APPETITE_STEP[experience.id] : 0),
  );
  const hc: HardConstraintsV4 = {
    ...base.hc,
    allowed_care_levels: [...CARE_LEVELS],
    exclude_challenging: false,
    care_appetite: CARE_LEVELS[appetite],
  };
  const routed = applyRouting(base.tw, types, cfg);
  return {
    hc,
    tw: routed.type_weights,
    tags: base.tags,
    hum: base.hum,
    rtype: routed.result_type,
    raw: routed.type_weights_raw,
    routes: routed.inactive_routes,
  };
}

function careFit(plant: PlantRecord & { care_level: CareLevel }, hc: HardConstraintsV4): number {
  const distance = CARE_ORDER[plant.care_level] - CARE_ORDER[hc.care_appetite];
  return CARE_FIT[distance];
}

export function softScoreV4(
  plant: PlantRecord & { care_level: CareLevel },
  tags: Record<string, number>,
  rtype: string,
  hum: string | null,
  types: TypeRecordV4[],
  hc: HardConstraintsV4,
): number {
  const ptags = (plant.personality_tags ?? []).filter((tag) => MATCHING_TAGS.has(tag));
  const points = ptags.map((tag) => tags[tag] ?? 0).sort((a, b) => b - a);
  let score = points.slice(0, ANSWER_TAG_CAP).reduce((sum, value) => sum + value, 0);
  const typeTags = types.find((type) => type.id === rtype)?.plant_tags ?? [];
  const have = new Set(ptags);
  let overlap = 0;
  for (const tag of typeTags) if (have.has(tag)) overlap += 1;
  score += TYPE_AFFINITY * overlap;
  if (hum !== null && plant.humidity != null && plant.humidity in HUM_ORDER && hum in HUM_ORDER) {
    const delta = HUM_ORDER[plant.humidity] - HUM_ORDER[hum];
    score += delta === 0 ? 1 : delta >= 2 ? -2 : 0;
  }
  score += careFit(plant, hc);
  return score;
}

function heightOf(plant: PlantRecord): number {
  const height = plant.mature_size?.height_in_max;
  return typeof height === "number" && height !== 0 ? height : 1_000_000_000;
}

function careDistance(plant: PlantRecord & { care_level: CareLevel }, hc: HardConstraintsV4): number {
  return Math.abs(CARE_ORDER[plant.care_level] - CARE_ORDER[hc.care_appetite]);
}

function sizeDistance(plant: PlantRecord, hc: HardConstraints): number {
  const plantSize = SIZE_ORDER[plant.space_class ?? ""] ?? 9;
  const room = SIZE_ORDER[hc.max_size] ?? 9;
  return Math.abs(plantSize - room);
}

function compareId(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

/** v4.0 tie-breaks after the score: care-appetite distance, room-size distance, height, id. */
export function compareV4TieBreak(
  a: PlantRecordV4 & { care_level: CareLevel },
  b: PlantRecordV4 & { care_level: CareLevel },
  hc: HardConstraintsV4,
): number {
  const care = careDistance(a, hc) - careDistance(b, hc);
  if (care) return care;
  const size = sizeDistance(a, hc) - sizeDistance(b, hc);
  if (size) return size;
  const height = heightOf(a) - heightOf(b);
  if (height) return height;
  return compareId(a.id, b.id);
}

function familyOf(plant: PlantRecordV4): string {
  return plant.family || `_${plant.id}`;
}

export function selectTopV4(ranked: PlantRecordV4[]): { shown: PlantRecordV4[]; relaxed: boolean } {
  const chosen: number[] = [];
  const counts = new Map<string, number>();
  for (let index = 0; index < ranked.length && chosen.length < RESULT_SET_SIZE; index += 1) {
    const family = familyOf(ranked[index]);
    if ((counts.get(family) ?? 0) >= MAX_PER_FAMILY) continue;
    chosen.push(index);
    counts.set(family, (counts.get(family) ?? 0) + 1);
  }
  let relaxed = false;
  if (chosen.length < RESULT_SET_SIZE) {
    for (let index = 0; index < ranked.length && chosen.length < RESULT_SET_SIZE; index += 1) {
      if (chosen.includes(index)) continue;
      chosen.push(index);
      relaxed = true;
    }
  }
  chosen.sort((a, b) => a - b);
  return { shown: chosen.map((index) => ranked[index]), relaxed };
}

function pickPayload(plant: PlantRecord & { care_level: CareLevel }): PickPayload {
  const label = CARE_LABELS[plant.care_level];
  return {
    id: plant.id,
    care_level: plant.care_level,
    care_label: label.label,
    care_badge: label.badge,
    care_copy: label.copy,
  };
}

export function computeUnlockHintsV4(
  plants: PlantRecord[],
  hc: HardConstraints,
  mode: Mode,
): ScoreResultV4["unlock_hints"] {
  const hints: ScoreResultV4["unlock_hints"] = [];
  for (const filter of UNLOCK_FILTER_ORDER_V4) {
    let wouldUnlock = 0;
    for (const plant of plants) {
      const reasons = failReasonsV4(plant, hc, mode);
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
        UNLOCK_FILTER_ORDER_V4.indexOf(a.filter as (typeof UNLOCK_FILTER_ORDER_V4)[number]) -
          UNLOCK_FILTER_ORDER_V4.indexOf(b.filter as (typeof UNLOCK_FILTER_ORDER_V4)[number]),
    )
    .slice(0, UNLOCK_HINT_MAX);
}

export function computeLimitingConstraintsV4(
  plants: PlantRecord[],
  hc: HardConstraints,
  mode: Mode,
): ScoreResultV4["limiting_constraints"] {
  const counts = new Map<string, number>();
  for (const plant of plants) {
    for (const reason of failReasonsV4(plant, hc, mode)) {
      if (reason === "care_data") continue;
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
    .sort((a, b) => b.excluded_count - a.excluded_count || compareId(a.id, b.id));
}

export function score(
  answerIds: string[],
  plants: PlantRecordV4[],
  mode: Mode,
  answerMap: Record<string, AnswerRecord>,
  types: TypeRecordV4[],
  cfg: ScoreCfg = {},
): ScoreResultV4 {
  const answers = answerIds.map((id) => {
    const answer = answerMap[id];
    if (!answer) throw new Error(`unknown answer ${id}`);
    return answer;
  });
  const { hc, tw, tags, hum, rtype, raw, routes } = combineV4(answers, types, cfg);
  const pool: (PlantRecordV4 & { care_level: CareLevel })[] = [];
  const dataErrors: string[] = [];
  for (const plant of plants) {
    const reasons = failReasonsV4(plant, hc, mode);
    if (reasons.length === 0 && careValid(plant)) pool.push(plant);
    else if (reasons.includes("care_data")) dataErrors.push(plant.id);
  }
  const eligible = pool.length;
  const status = eligible >= RESULT_SET_SIZE ? "ok" : eligible > 0 ? "tough_room_partial" : "tough_room_empty";
  const scores: Record<string, number> = {};
  for (const plant of pool) scores[plant.id] = softScoreV4(plant, tags, rtype, hum, types, hc);
  let shownPlants: (PlantRecordV4 & { care_level: CareLevel })[];
  let relaxed = false;
  if (status === "ok") {
    const ranked = [...pool].sort((a, b) => {
      if (scores[a.id] !== scores[b.id]) return scores[b.id] - scores[a.id];
      const care = careDistance(a, hc) - careDistance(b, hc);
      if (care) return care;
      const size = sizeDistance(a, hc) - sizeDistance(b, hc);
      if (size) return size;
      const height = heightOf(a) - heightOf(b);
      if (height) return height;
      return compareId(a.id, b.id);
    });
    const selected = selectTopV4(ranked);
    shownPlants = selected.shown as (PlantRecordV4 & { care_level: CareLevel })[];
    relaxed = selected.relaxed;
  } else {
    shownPlants = [...pool].sort((a, b) => {
      const care = careDistance(a, hc) - careDistance(b, hc);
      if (care) return care;
      const height = heightOf(a) - heightOf(b);
      if (height) return height;
      return compareId(a.id, b.id);
    });
  }
  const shown = shownPlants.map((plant) => plant.id);
  return {
    result_type: rtype,
    type_weights: tw,
    type_weights_raw: raw,
    inactive_routes: routes,
    combined_hard_constraints: hc,
    eligible_count: eligible,
    status,
    top_plants: shown,
    plants: shown,
    picks: shownPlants.map((plant) => pickPayload(plant)),
    scores,
    family_cap_relaxed: relaxed,
    data_errors_excluded: dataErrors,
    unlock_hints: status === "ok" ? [] : computeUnlockHintsV4(plants, hc, mode),
    limiting_constraints: computeLimitingConstraintsV4(plants, hc, mode),
    long_absence_tip: Boolean(hc.long_absence_tip),
    long_absence_tip_message: hc.long_absence_tip ? LONG_ABSENCE_TIP_MESSAGE : null,
    mode,
  };
}
