import plants from "../data/plants.json" with { type: "json" };
import { safetyLabel } from "./safety-label.ts";

export type LabelPair = { pet: string; kid: string };

export type LabelSlot = {
  id: string;
  /** Set when this line shows the pet label. */
  pet: string | null;
  /** Set when this line shows the kid label. */
  kid: string | null;
};

const PET = "Pet safety not confirmed|Caution: toxic to pets|Pets: Safety unknown|Pet-safe";
const KID = "Kid safety not confirmed|Caution: toxic to kids|Kids: Safety unknown|Kid-safe";
const LABEL = `${PET}|${KID}`;

const FACT_LINE = /^(?:- )?\*\*\[[^\]]+\]\(\/plants\/([^/]+)\/\)\*\*/;
const FACT_SLOT = new RegExp(`; (${PET}); (${KID})(?=\\.)`);
const TABLE_SLOT = new RegExp(`(${PET}); (${KID})(?=\\s*\\|\\s*$)`);
const MORE_LINE = /^- \[[^\]]+\]\(\/plants\/([^/]+)\/\) — /;
const MORE_SLOT = new RegExp(` · (${PET}) · (${KID})\\s*$`);
const SAFETY_LINE = /^- Safety labels:/;
const SAFETY_SLOT = new RegExp(`(${PET}) · (${KID})\\s*$`);
const COLON_LINE = new RegExp(`^(- \\[[^\\]]+\\]\\(/plants\\/([^/]+)\\/\\): )(${LABEL})(\\.)$`);
const IS_LABEL = new RegExp(`\\bis (${LABEL})\\b`);
const byId = new Map(plants.map((plant) => [plant.id, plant]));

function isPetLabel(text: string): boolean {
  return text.startsWith("Pet") || text.startsWith("Caution: toxic to pets");
}

/**
 * Pet-safe and Kid-safe come only from `safetyLabel`, which requires `non_toxic`.
 * Anything else throws so a safe word cannot slip through from the markdown snapshot.
 */
export function labelForPlant(id: string): LabelPair {
  const plant = byId.get(id);
  if (!plant) throw new Error(`Unknown plant ${id}`);
  const pet = safetyLabel("pets", plant.pet_safety);
  const kid = safetyLabel("kids", plant.human_safety);
  if (pet.text === "Pet-safe" && (plant.pet_safety.cats !== "non_toxic" || plant.pet_safety.dogs !== "non_toxic")) {
    throw new Error(`Refusing Pet-safe for ${id}`);
  }
  if (kid.text === "Kid-safe" && plant.human_safety.humans !== "non_toxic") {
    throw new Error(`Refusing Kid-safe for ${id}`);
  }
  if (/\bsafe\b/i.test(pet.text) && pet.text !== "Pet-safe") throw new Error(`Unexpected pet label for ${id}`);
  if (/\bsafe\b/i.test(kid.text) && kid.text !== "Kid-safe") throw new Error(`Unexpected kid label for ${id}`);
  return { pet: pet.text, kid: kid.text };
}

function idsIn(line: string): string[] {
  return [...line.matchAll(/\/plants\/([^/]+)\//g)].map((match) => match[1]);
}

/**
 * Replace pet and kid labels on plant lines with the live record.
 * Prose that explains what the words mean is left as written.
 */
export function applyLiveLabels(
  markdown: string,
  labelFor: (id: string) => LabelPair = labelForPlant,
): { markdown: string; slots: LabelSlot[] } {
  const slots: LabelSlot[] = [];
  let current: string | undefined;
  const lines = markdown.split("\n").map((line) => {
    const heading = /^### \[[^\]]+\]\(\/plants\/([^/]+)\/\)/.exec(line);
    if (heading) current = heading[1];

    if (SAFETY_LINE.test(line)) {
      if (!current) throw new Error(`Safety labels without a plant: ${line}`);
      if (!SAFETY_SLOT.test(line)) throw new Error(`Unrecognized safety line: ${line}`);
      const pair = labelFor(current);
      slots.push({ id: current, pet: pair.pet, kid: pair.kid });
      return line.replace(SAFETY_SLOT, `${pair.pet} · ${pair.kid}`);
    }

    const fact = FACT_LINE.exec(line);
    if (fact) {
      if (idsIn(line).length !== 1) throw new Error(`Fact line should name one plant: ${line}`);
      if (!FACT_SLOT.test(line)) throw new Error(`Fact line missing labels: ${line.slice(0, 160)}`);
      const pair = labelFor(fact[1]);
      slots.push({ id: fact[1], pet: pair.pet, kid: pair.kid });
      return line.replace(FACT_SLOT, `; ${pair.pet}; ${pair.kid}`);
    }

    if (line.startsWith("|") && idsIn(line).length === 1) {
      const id = idsIn(line)[0];
      if (!TABLE_SLOT.test(line)) throw new Error(`Table row missing labels: ${line}`);
      const pair = labelFor(id);
      slots.push({ id, pet: pair.pet, kid: pair.kid });
      return line.replace(TABLE_SLOT, `${pair.pet}; ${pair.kid}`);
    }

    const more = MORE_LINE.exec(line);
    if (more) {
      if (!MORE_SLOT.test(line)) throw new Error(`More-list line missing labels: ${line}`);
      const pair = labelFor(more[1]);
      slots.push({ id: more[1], pet: pair.pet, kid: pair.kid });
      return line.replace(MORE_SLOT, ` · ${pair.pet} · ${pair.kid}`);
    }

    const colon = COLON_LINE.exec(line);
    if (colon) {
      const id = colon[2];
      const found = colon[3];
      const pair = labelFor(id);
      const live = isPetLabel(found) ? pair.pet : pair.kid;
      slots.push({
        id,
        pet: isPetLabel(found) ? pair.pet : null,
        kid: isPetLabel(found) ? null : pair.kid,
      });
      return `${colon[1]}${live}${colon[4]}`;
    }

    if (idsIn(line).length === 1 && IS_LABEL.test(line)) {
      const id = idsIn(line)[0];
      const pair = labelFor(id);
      return line.replace(IS_LABEL, (_full, found: string) => {
        const pet = isPetLabel(found);
        slots.push({ id, pet: pet ? pair.pet : null, kid: pet ? null : pair.kid });
        return `is ${pet ? pair.pet : pair.kid}`;
      });
    }

    return line;
  });
  return { markdown: lines.join("\n"), slots };
}
