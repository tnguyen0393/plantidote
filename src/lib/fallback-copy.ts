/**
 * Tough room note, composed from quiz-spec v3 wording.
 * Unlock hints here follow the spec (also computed when the list is short,
 * never pets / kids / indoor_only). scorer.ts unlock_hints stay a literal
 * port of scorer.py, which only fills them on an empty production result and
 * still counts indoor_only.
 */

import { failReasons, type HardConstraints, type PlantRecord, type ScoreResult } from "./scorer.ts";

const PLAIN: Record<string, string> = {
  light: "your place doesn't get much light",
  care_level: "you're looking for something very low-maintenance",
  travel: "you're away from home a lot",
  space: "you're working with a small space",
  pets: "you have a pet who might nibble",
  kids: "kids (including visitors) might be around the plants",
  indoor_only: "we're matching indoor houseplants only",
};

const UNLOCK: Record<string, string> = {
  light:
    "A grow light or a brighter spot would open up {would_unlock} plants that already meet your other must-haves.",
  care_level:
    "A little more weekly care time would open up {would_unlock} plants that already meet your other must-haves.",
  travel:
    "A self-watering pot would open up {would_unlock} plants that already meet your other must-haves.",
  space:
    "A bit more room would open up {would_unlock} plants that already meet your other must-haves.",
};

const CHECK_BACK = "Check back — we're adding plants.";

export type LimitingConstraint = {
  id: string;
  excluded_count: number;
  plain_words: string;
};

export type SpecUnlockHint = {
  filter: string;
  would_unlock: number;
  tip_plain_words: string;
};

const HINT_ORDER = ["light", "care_level", "travel", "space"];

export function limitingConstraints(
  plants: PlantRecord[],
  hc: HardConstraints,
): LimitingConstraint[] {
  const counts = new Map<string, number>();
  for (const plant of plants) {
    const reasons = new Set(failReasons(plant, hc, "production"));
    for (const reason of reasons) counts.set(reason, (counts.get(reason) ?? 0) + 1);
  }
  return [...counts.entries()]
    .map(([id, excluded_count]) => ({
      id,
      excluded_count,
      plain_words: PLAIN[id] ?? id,
    }))
    .sort((a, b) => b.excluded_count - a.excluded_count || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

export function specUnlockHints(
  plants: PlantRecord[],
  hc: HardConstraints,
): SpecUnlockHint[] {
  const hints: SpecUnlockHint[] = [];
  for (const filter of HINT_ORDER) {
    let wouldUnlock = 0;
    for (const plant of plants) {
      const reasons = failReasons(plant, hc, "production");
      if (reasons.length === 1 && reasons[0] === filter) wouldUnlock += 1;
    }
    if (!wouldUnlock) continue;
    hints.push({
      filter,
      would_unlock: wouldUnlock,
      tip_plain_words: UNLOCK[filter].replace("{would_unlock}", String(wouldUnlock)),
    });
  }
  return hints
    .sort(
      (a, b) =>
        b.would_unlock - a.would_unlock ||
        HINT_ORDER.indexOf(a.filter) - HINT_ORDER.indexOf(b.filter),
    )
    .slice(0, 2);
}

function tipsText(hints: SpecUnlockHint[]): string {
  if (!hints.length) return "";
  return hints.map((h) => h.tip_plain_words).join(" ") + " ";
}

/**
 * Honest fallback copy when fewer than 5 plants qualify.
 * Returns null when status is "ok".
 */
export function fallbackNote(result: ScoreResult, plants: PlantRecord[]): string | null {
  if (result.status === "ok") return null;
  const hc = result.combined_hard_constraints;
  const hints = specUnlockHints(plants, hc);
  const limiting = limitingConstraints(plants, hc);
  const n = result.eligible_count;
  const plantWord = n === 1 ? "plant" : "plants";
  const verb = n === 1 ? "is" : "are";
  const tip = tipsText(hints);
  const ids = new Set(limiting.map((item) => item.id));

  if (result.status === "tough_room_empty") {
    if (!hints.length && (ids.has("pets") || ids.has("kids"))) {
      return `Tough room! Nothing on our list meets the safety bar for this home yet. We won't recommend a plant that doesn't, and we won't suggest changing your pet or kid answers just to get a list. ${CHECK_BACK}`;
    }
    return `Tough room! We don't have a plant that can safely handle this combo yet, and we'd rather show you none than set one up to fail. ${tip}${CHECK_BACK}`;
  }

  if (ids.has("pets")) {
    return `Tough room! Only ${n} ${plantWord} ${verb} safely pet-friendly for this home, and we're not going to pad the list. ${tip}We won't suggest ignoring the pet-safety bar.`;
  }
  if (ids.has("kids")) {
    // TODO(content editor): the spec's example sentences name pets, not a kids-only lead. This line uses the spec's safety rule and the "won't suggest ignoring" / "won't pad" wording.
    return `Tough room! Only ${n} ${plantWord} ${verb} safe around kids for this home, and we're not going to pad the list. ${tip}We won't suggest ignoring the kid-safety bar.`;
  }
  if (limiting[0]?.id === "travel") {
    return `Tough room! We found ${n} ${plantWord} that can safely keep up with how often you're away. ${tip}We kept pet and kid safety exactly as you answered.`;
  }
  const why = limiting
    .slice(0, 2)
    .map((item) => item.plain_words)
    .filter(Boolean);
  const whyText = why.length ? why.join(" and ") : "this setup is a tight match";
  return `Tough room! Only ${n} ${plantWord} on our list can safely handle this setup — ${whyText}, and we won't pretend otherwise. ${tip}We're not going to pad the list with plants that would struggle.`;
}
