/**
 * Quiz spec v4.1 scorer.
 * Hard filters stay in scorer-v4 / scorer.ts. This file only reorders an
 * already-filtered pool: popularity penalty, then retake slots.
 * All ranking arithmetic is integer milli-points.
 */

import {
  CARE_LABELS,
  combineV4,
  compareV4TieBreak,
  computeUnlockHintsV4,
  failReasonsV4,
  score,
  selectTopV4,
  softScoreV4,
  type AnswerRecord,
  type CareLevel,
  type HardConstraintsV4,
  type PickPayload,
  type PlantRecordV4,
  type ScoreCfg,
  type ScoreResultV4,
  type TypeRecordV4,
} from "./scorer-v4.ts";
import { RESULT_SET_SIZE, type Mode } from "./scorer.ts";

export const SPEC_VERSION = "4.1";
export const CATALOG_VERSION = "b5h-53";
export const R_MAX = 99;
export const MILLI = 1000;
export const PENALTY_STRENGTH_MILLI = 2000;
export const RETAKE_BAND_MILLI = 1000;
export const BLOOM_BAND_MILLI = 1000;
export const SEED_PREFIX = "plantidote|v4.1";
const MAX_PER_FAMILY = 2;

export type PenaltyTable = {
  catalog_version: string;
  penalty_milli: Record<string, number>;
};

export type RetakeHint = {
  reason: "every_safe_plant_shown" | "no_unseen_plant_within_band";
  eligible_count: number;
  unlock_hints: ScoreResultV4["unlock_hints"];
};

export type ScoreResultV41 = ScoreResultV4 & {
  spec_version: typeof SPEC_VERSION;
  catalog_version: string;
  r: number;
  adjusted_milli?: Record<string, number>;
  retake_exhausted: boolean;
  retake_new_count: number | null;
  retake_hint: RetakeHint | null;
  bloom_slot: string | null;
  next_retake_has_new: boolean;
  next_retake_new_count: number;
};

type RankedPlant = PlantRecordV4 & { care_level: CareLevel };

function isCareLevel(plant: PlantRecordV4): plant is RankedPlant {
  return plant.care_level === "easy" || plant.care_level === "moderate" || plant.care_level === "challenging";
}

function familyOf(plant: PlantRecordV4): string {
  return plant.family || `_${plant.id}`;
}

function hasFlowering(plant: PlantRecordV4): boolean {
  return (plant.personality_tags ?? []).includes("flowering");
}

function pickPayload(plant: RankedPlant): PickPayload {
  const label = CARE_LABELS[plant.care_level];
  return {
    id: plant.id,
    care_level: plant.care_level,
    care_label: label.label,
    care_badge: label.badge,
    care_copy: label.copy,
  };
}

/** round-half-up of strength * count / maxCount, integers only. */
export function penaltyMilli(count: number, maxCount: number, strengthMilli = PENALTY_STRENGTH_MILLI): number {
  if (maxCount <= 0 || count <= 0) return 0;
  return Math.floor((2 * strengthMilli * count + maxCount) / (2 * maxCount));
}

export async function sha256Hex(message: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(message));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Lowercase hex SHA-256 of plantidote|v4.1|<a>|<r>|<plant id>. Smaller hex sorts first. */
export async function seedHex(answerIds: readonly string[], r: number, plantId: string): Promise<string> {
  return sha256Hex(`${SEED_PREFIX}|${answerIds.join(",")}|${r}|${plantId}`);
}

async function seedMap(answerIds: readonly string[], r: number, pool: readonly RankedPlant[]): Promise<Map<string, string>> {
  const pairs = await Promise.all(pool.map(async (plant) => [plant.id, await seedHex(answerIds, r, plant.id)] as const));
  return new Map(pairs);
}

function flowerSlot(
  chosen: RankedPlant[],
  ranked: readonly RankedPlant[],
  adj: Map<string, number>,
  floor: number,
  protectIds: Set<string>,
  preferUnseen?: Set<string>,
): { chosen: RankedPlant[]; applied: boolean; reason: string } {
  if (chosen.some(hasFlowering)) return { chosen, applied: false, reason: "already_has_flowering" };
  let candidates = ranked.filter(
    (plant) => hasFlowering(plant) && !chosen.some((pick) => pick.id === plant.id) && (adj.get(plant.id) ?? 0) >= floor,
  );
  if (preferUnseen) {
    candidates = [...candidates].sort((a, b) => Number(preferUnseen.has(a.id)) - Number(preferUnseen.has(b.id)));
  }
  for (const candidate of candidates) {
    for (let index = chosen.length - 1; index >= 0; index -= 1) {
      if (protectIds.has(chosen[index].id)) continue;
      const trial = [...chosen.slice(0, index), ...chosen.slice(index + 1), candidate];
      const counts = new Map<string, number>();
      for (const plant of trial) counts.set(familyOf(plant), (counts.get(familyOf(plant)) ?? 0) + 1);
      const highest = Math.max(...counts.values());
      if (highest <= MAX_PER_FAMILY) return { chosen: trial, applied: true, reason: "swapped" };
    }
  }
  return { chosen, applied: false, reason: candidates.length ? "family_cap_blocks" : "no_flowering_in_band" };
}

type Take = { picks: RankedPlant[]; newCount: number; bloom: string | null; relaxed: boolean };

async function selectTakes(
  answerIds: readonly string[],
  pool: RankedPlant[],
  hc: HardConstraintsV4,
  tags: Record<string, number>,
  hum: string | null,
  rtype: string,
  types: TypeRecordV4[],
  penalty: Record<string, number>,
  rmax: number,
  bloomSlot: boolean,
): Promise<{ takes: Take[]; adj: Map<string, number> }> {
  const adj = new Map<string, number>();
  for (const plant of pool) {
    adj.set(plant.id, MILLI * softScoreV4(plant, tags, rtype, hum, types, hc) - (penalty[plant.id] ?? 0));
  }
  const ranked = [...pool].sort((a, b) => {
    const byScore = (adj.get(b.id) ?? 0) - (adj.get(a.id) ?? 0);
    if (byScore) return byScore;
    return compareV4TieBreak(a, b, hc);
  });
  const selected = selectTopV4(ranked);
  let take0 = selected.shown as RankedPlant[];
  const fifth = Math.min(...take0.map((plant) => adj.get(plant.id) ?? 0));
  const hero = take0[0];
  const bloomOn = bloomSlot && rtype === "bloom_chaser";
  let why0: string | null = null;
  if (bloomOn) {
    const slotted = flowerSlot(take0, ranked, adj, fifth - BLOOM_BAND_MILLI, new Set([hero.id]));
    take0 = slotted.chosen;
    why0 = slotted.reason;
  }
  const takes: Take[] = [{ picks: take0, newCount: take0.length, bloom: why0, relaxed: selected.relaxed }];
  const seen: string[] = take0.map((plant) => plant.id);
  const floor = fifth - RETAKE_BAND_MILLI;
  const seeds = new Map<number, Map<string, string>>();
  if (rmax >= 1) {
    await Promise.all(
      Array.from({ length: rmax }, (_, index) => index + 1).map(async (retake) => {
        seeds.set(retake, await seedMap(answerIds, retake, pool));
      }),
    );
  }
  for (let retake = 1; retake <= rmax; retake += 1) {
    const seenSet = new Set(seen);
    const previous = new Set(takes[takes.length - 1].picks.map((plant) => plant.id));
    const bucket = (plant: RankedPlant) => {
      if ((adj.get(plant.id) ?? 0) >= floor) {
        if (!seenSet.has(plant.id)) return 0;
        if (!previous.has(plant.id)) return 1;
      }
      return 2;
    };
    const seedFor = seeds.get(retake);
    if (!seedFor) throw new Error(`missing seed for retake ${retake}`);
    const order = [...ranked].sort((a, b) => {
      const byBucket = bucket(a) - bucket(b);
      if (byBucket) return byBucket;
      const byScore = (adj.get(b.id) ?? 0) - (adj.get(a.id) ?? 0);
      if (byScore) return byScore;
      const seedA = seedFor.get(a.id) ?? "";
      const seedB = seedFor.get(b.id) ?? "";
      if (seedA < seedB) return -1;
      if (seedA > seedB) return 1;
      return 0;
    });
    const chosen: RankedPlant[] = [hero];
    const counts = new Map<string, number>([[familyOf(hero), 1]]);
    for (const plant of order) {
      if (chosen.length >= RESULT_SET_SIZE) break;
      if (plant.id === hero.id || (counts.get(familyOf(plant)) ?? 0) >= MAX_PER_FAMILY) continue;
      chosen.push(plant);
      counts.set(familyOf(plant), (counts.get(familyOf(plant)) ?? 0) + 1);
    }
    let relaxed = false;
    const chosenIds = new Set(chosen.map((plant) => plant.id));
    for (const plant of order) {
      if (chosen.length >= RESULT_SET_SIZE) break;
      if (chosenIds.has(plant.id)) continue;
      chosen.push(plant);
      chosenIds.add(plant.id);
      relaxed = true;
    }
    let why: string | null = null;
    let picks = chosen;
    if (bloomOn) {
      const slotted = flowerSlot(picks, order, adj, fifth - BLOOM_BAND_MILLI, new Set([hero.id]), seenSet);
      picks = slotted.chosen;
      why = slotted.reason;
    }
    const fresh = picks.map((plant) => plant.id).filter((id) => !seenSet.has(id));
    takes.push({ picks, newCount: fresh.length, bloom: why, relaxed });
    seen.push(...fresh);
  }
  return { takes, adj };
}

export async function scoreV41(
  answerIds: readonly string[],
  plants: PlantRecordV4[],
  mode: Mode,
  answerMap: Record<string, AnswerRecord>,
  types: TypeRecordV4[],
  penalty: PenaltyTable,
  r = 0,
  cfg: ScoreCfg & { bloomSlot?: boolean } = {},
): Promise<ScoreResultV41> {
  if (!Number.isInteger(r) || r < 0 || r > R_MAX) throw new Error("r must be an int in 0..99");
  const answers = answerIds.map((id) => {
    const answer = answerMap[id];
    if (!answer) throw new Error(`unknown answer ${id}`);
    return answer;
  });
  const bloomSlot = cfg.bloomSlot !== false;
  const base = score([...answerIds], plants, mode, answerMap, types, cfg);
  const { hc, tags, hum, rtype } = combineV4(answers, types, cfg);
  const pool: RankedPlant[] = [];
  for (const plant of plants) {
    if (failReasonsV4(plant, hc, mode).length === 0 && isCareLevel(plant)) pool.push(plant);
  }
  const out: ScoreResultV41 = {
    ...base,
    spec_version: SPEC_VERSION,
    catalog_version: penalty.catalog_version,
    r,
    retake_exhausted: false,
    retake_new_count: null,
    retake_hint: null,
    bloom_slot: null,
    next_retake_has_new: false,
    next_retake_new_count: 0,
  };
  if (pool.length <= RESULT_SET_SIZE) {
    if (r > 0) {
      out.retake_exhausted = true;
      out.retake_new_count = 0;
      out.retake_hint = {
        reason: "every_safe_plant_shown",
        eligible_count: pool.length,
        unlock_hints: computeUnlockHintsV4(plants, hc, mode),
      };
    }
    if (rtype === "bloom_chaser" && bloomSlot) {
      out.bloom_slot = pool.some(hasFlowering) ? "already_has_flowering" : "no_flowering_in_band";
    }
    return out;
  }
  const { takes, adj } = await selectTakes(
    answerIds,
    pool,
    hc,
    tags,
    hum,
    rtype,
    types,
    penalty.penalty_milli,
    r,
    bloomSlot,
  );
  const take = takes[r];
  const ids = take.picks.map((plant) => plant.id);
  out.plants = ids;
  out.top_plants = ids;
  out.picks = take.picks.map((plant) => pickPayload(plant));
  out.family_cap_relaxed = take.relaxed;
  out.bloom_slot = take.bloom;
  out.adjusted_milli = Object.fromEntries(ids.map((id) => [id, adj.get(id) ?? 0]));
  if (r > 0) {
    out.retake_new_count = take.newCount;
    out.retake_exhausted = take.newCount === 0;
    if (take.newCount === 0) {
      out.retake_hint = {
        reason: "no_unseen_plant_within_band",
        eligible_count: pool.length,
        unlock_hints: computeUnlockHintsV4(plants, hc, mode),
      };
    }
  }
  if (r < R_MAX) {
    const next = await selectTakes(answerIds, pool, hc, tags, hum, rtype, types, penalty.penalty_milli, r + 1, bloomSlot);
    const shown = new Set(takes.slice(0, r + 1).flatMap((item) => item.picks.map((plant) => plant.id)));
    const added = next.takes[r + 1].picks.filter((plant) => !shown.has(plant.id));
    out.next_retake_new_count = added.length;
    out.next_retake_has_new = added.length > 0;
  }
  return out;
}
