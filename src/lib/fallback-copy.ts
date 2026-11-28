/**
 * Tough room note from quiz spec v3.1.
 * Count phrases and unlock tips use the spec templates (singular iff the count is 1).
 * Unlock hints and limiting constraints come from the scorer payload.
 * The kids-only lead is still a content-editor TODO; v3.1 did not supply that sentence.
 */

import {
  CHECK_BACK_LINE,
  ELIGIBLE_COUNT_TEMPLATES,
  renderTemplate,
} from "./scorer.ts";

type FallbackInput = {
  status: string;
  eligible_count: number;
  unlock_hints: { tip_plain_words: string }[];
  limiting_constraints: { id: string; plain_words: string }[];
};

function tipsText(result: FallbackInput): string {
  if (!result.unlock_hints.length) return "";
  return `${result.unlock_hints.map((hint) => hint.tip_plain_words).join(" ")} `;
}

/**
 * Honest fallback copy when fewer than 5 plants qualify.
 * Returns null when status is "ok".
 */
export function fallbackNote(result: FallbackInput): string | null {
  if (result.status === "ok") return null;
  const n = result.eligible_count;
  const tip = tipsText(result);
  const ids = new Set(result.limiting_constraints.map((item) => item.id));
  const onlyN = renderTemplate(ELIGIBLE_COUNT_TEMPLATES.only_n_handle_setup, n, { eligible_count: n });
  const foundN = renderTemplate(ELIGIBLE_COUNT_TEMPLATES.we_found_n_keep_up, n, { eligible_count: n });
  const petN = renderTemplate(ELIGIBLE_COUNT_TEMPLATES.only_n_pet_friendly, n, { eligible_count: n });

  if (result.status === "tough_room_empty") {
    if (!result.unlock_hints.length && (ids.has("pets") || ids.has("kids"))) {
      return `Tough room! Nothing on our list meets the safety bar for this home yet. We won't recommend a plant that doesn't, and we won't suggest changing your pet or kid answers just to get a list. ${CHECK_BACK_LINE}`;
    }
    return `Tough room! We don't have a plant that can safely handle this combo yet, and we'd rather show you none than set one up to fail. ${tip}${CHECK_BACK_LINE}`;
  }

  if (ids.has("pets")) {
    return `Tough room! ${petN} ${tip}We won't suggest ignoring the pet-safety bar.`;
  }
  if (ids.has("kids")) {
    // TODO(content editor): the spec's example sentences name pets, not a kids-only lead. v3.1 defers this sentence. The count still follows number agreement.
    const plantWord = n === 1 ? "plant" : "plants";
    const verb = n === 1 ? "is" : "are";
    return `Tough room! Only ${n} ${plantWord} ${verb} safe around kids for this home, and we're not going to pad the list. ${tip}We won't suggest ignoring the kid-safety bar.`;
  }
  if (result.limiting_constraints[0]?.id === "travel") {
    return `Tough room! ${foundN} ${tip}We kept pet and kid safety exactly as you answered.`;
  }
  const why = result.limiting_constraints
    .slice(0, 2)
    .map((item) => item.plain_words)
    .filter(Boolean);
  const whyText = why.length ? why.join(" and ") : "this setup is a tight match";
  return `Tough room! ${onlyN} — ${whyText}, and we won't pretend otherwise. ${tip}We're not going to pad the list with plants that would struggle.`;
}
