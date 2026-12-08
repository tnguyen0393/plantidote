import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");

const V3_SCORER_SHA256 = "bb6dff54b697afae4f66c572cf27e7134f0491763354446ec67476746e972b83";
const CATALOG_SHA256 = "db6121ceb216793fb69c10f9eb1dc39995aaa0fc2c813bb4c53ae4f0340ed857";
const PENALTY_SHA256 = "80e6090c18532c3510b5f93889a924b0e8aebffe8568a1a1117322c3c912d450";
const PENALTY_FILE_SHA256 = "ea6eda06c8cf41fe17ec1cfccbada7cb436b752e109237ed2bbb4329b052ef4f";

/**
 * Fields the filters, scorer, and penalty builder read.
 * Grep of src/lib/scorer.ts, scorer-v4.ts, and scorer-v41.ts:
 * id, family, personality_tags, humidity, care_level, light,
 * water_need, _projected_water_need, indoor_outdoor, space_class,
 * mature_size.height_in_max, pet_safety.cats, pet_safety.dogs,
 * pet_safety.cats_basis, pet_safety.dogs_basis, human_safety.humans,
 * human_safety.basis.
 * The penalty table is counted by running that same scorer, so it reads no further plant fields.
 * Basis fields do not change eligibility (a toxic value is toxic either way) and are still
 * part of this contract because the labels and a future ruling read them.
 */
const SCORING_FIELDS = [
  "id",
  "family",
  "personality_tags",
  "humidity",
  "care_level",
  "light",
  "water_need",
  "_projected_water_need",
  "indoor_outdoor",
  "space_class",
  "height_in_max",
  "pet_safety.cats",
  "pet_safety.dogs",
  "pet_safety.cats_basis",
  "pet_safety.dogs_basis",
  "human_safety.humans",
  "human_safety.basis",
] as const;

type PlantJson = {
  id: string;
  family?: string | null;
  personality_tags?: string[] | null;
  humidity?: string | null;
  care_level?: string | null;
  light?: string[] | null;
  water_need?: string | null;
  _projected_water_need?: string | null;
  indoor_outdoor?: string | null;
  space_class?: string | null;
  mature_size?: { height_in_max?: number | null } | null;
  pet_safety?: {
    cats?: string | null;
    dogs?: string | null;
    cats_basis?: string | null;
    dogs_basis?: string | null;
  } | null;
  human_safety?: { humans?: string | null; basis?: string | null } | null;
};

function sha256(bytes: Buffer | string): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function read(rel: string): Buffer {
  return fs.readFileSync(path.join(root, rel));
}

function canonicalPenalty(map: Record<string, number>): string {
  const keys = Object.keys(map).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${map[key]}`).join(",")}}`;
}

function scoringRecord(plant: PlantJson) {
  const pet = plant.pet_safety ?? {};
  const human = plant.human_safety ?? {};
  return {
    id: plant.id,
    family: plant.family ?? null,
    personality_tags: plant.personality_tags ?? null,
    humidity: plant.humidity ?? null,
    care_level: plant.care_level ?? null,
    light: plant.light ?? null,
    water_need: plant.water_need ?? null,
    _projected_water_need: plant._projected_water_need ?? null,
    indoor_outdoor: plant.indoor_outdoor ?? null,
    space_class: plant.space_class ?? null,
    height_in_max: plant.mature_size?.height_in_max ?? null,
    pet_safety: {
      cats: pet.cats ?? null,
      dogs: pet.dogs ?? null,
      cats_basis: pet.cats_basis ?? null,
      dogs_basis: pet.dogs_basis ?? null,
    },
    human_safety: {
      humans: human.humans ?? null,
      basis: human.basis ?? null,
    },
  };
}

test("safety filters: reference/python/scorer.py sha256 is bb6dff54b697afae4f66c572cf27e7134f0491763354446ec67476746e972b83", () => {
  assert.equal(sha256(read("reference/python/scorer.py")), V3_SCORER_SHA256);
});

test("penalty table: canonical penalty_milli sha256 is penalty_sha256", () => {
  const table = JSON.parse(read("src/data/penalty/b5h-53.json").toString("utf8")) as {
    penalty_milli: Record<string, number>;
    penalty_sha256: string;
    catalog_sha256: string;
    types_sha256: string;
    questions_sha256: string;
    catalog_version: string;
  };
  assert.equal(table.catalog_version, "b5h-53");
  assert.equal(table.penalty_sha256, PENALTY_SHA256);
  assert.equal(sha256(canonicalPenalty(table.penalty_milli)), PENALTY_SHA256);
  assert.equal(sha256(read("src/data/penalty/b5h-53.json")), PENALTY_FILE_SHA256);
  assert.equal(read("public/penalty/b5h-53.json").equals(read("src/data/penalty/b5h-53.json")), true);
  assert.equal(table.catalog_sha256, CATALOG_SHA256);
  assert.equal(sha256(read("src/data/questions.json")), table.questions_sha256);
  assert.equal(sha256(read("reference/quiz-v41/types.v4.json")), table.types_sha256);
});

test("catalog: plants.json scoring fields match plants53-b5h.json for c=b5h-53", () => {
  // Dependency rule: c stays b5h-53 while these fields match the frozen catalog.
  // A change to any of them needs a new catalog version c and a rebuilt, re-frozen penalty table.
  assert.equal(sha256(read("reference/quiz-v41/plants53-b5h.json")), CATALOG_SHA256);
  const shipped = JSON.parse(read("src/data/plants.json").toString("utf8")) as PlantJson[];
  const frozen = JSON.parse(read("reference/quiz-v41/plants53-b5h.json").toString("utf8")) as PlantJson[];
  assert.equal(shipped.length, 53);
  const projected = shipped.map(scoringRecord);
  const paths = Object.entries(projected[0]).flatMap(([key, value]) =>
    value !== null && typeof value === "object" && !Array.isArray(value)
      ? Object.keys(value).map((child) => `${key}.${child}`)
      : [key],
  );
  assert.deepEqual([...paths].sort(), [...SCORING_FIELDS].sort());
  assert.deepEqual(projected, frozen.map(scoringRecord));
  const siteTypes = JSON.parse(read("src/data/types.json").toString("utf8")) as {
    id: string;
    live?: boolean;
    art_ruling?: string;
    character: { description: string; alt: string; palette_hint: string };
  }[];
  const frozenTypes = JSON.parse(read("reference/quiz-v41/types.v4.json").toString("utf8")) as typeof siteTypes;
  const scoringType = (type: (typeof siteTypes)[number]) => {
    const copy = {
      ...type,
      character: { alt: type.character.alt, palette_hint: type.character.palette_hint },
    };
    delete copy.art_ruling;
    return copy;
  };
  assert.deepEqual(siteTypes.map(scoringType), frozenTypes.map(scoringType));
  assert.equal(siteTypes.find((type) => type.id === "bloom_chaser")?.live, false);
  assert.equal(siteTypes.find((type) => type.id === "plant_nerd")?.live, false);
});
