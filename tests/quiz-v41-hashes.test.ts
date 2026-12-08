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
const PLANTS_JSON_SHA256 = "4b10d3e969b33128fd9ce51d89b425d712f27d74e769fa430289d661f7e41df2";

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
  };
  assert.equal(table.penalty_sha256, PENALTY_SHA256);
  assert.equal(sha256(canonicalPenalty(table.penalty_milli)), PENALTY_SHA256);
  assert.equal(sha256(read("src/data/penalty/b5h-53.json")), PENALTY_FILE_SHA256);
  assert.equal(read("public/penalty/b5h-53.json").equals(read("src/data/penalty/b5h-53.json")), true);
  assert.equal(table.catalog_sha256, CATALOG_SHA256);
  assert.equal(sha256(read("src/data/questions.json")), table.questions_sha256);
  assert.equal(sha256(read("reference/quiz-v41/types.v4.json")), table.types_sha256);
});

test("catalog: plants53-b5h.json sha256 is catalog_sha256 and plants.json scoring fields match it", () => {
  assert.equal(sha256(read("reference/quiz-v41/plants53-b5h.json")), CATALOG_SHA256);
  const shipped = JSON.parse(read("src/data/plants.json").toString("utf8")) as {
    id: string;
    flags?: { note?: string }[];
  }[];
  const frozen = JSON.parse(read("reference/quiz-v41/plants53-b5h.json").toString("utf8")) as {
    id: string;
    flags?: { note?: string }[];
  }[];
  const dropNotes = (plants: { flags?: { note?: string }[] }[]) =>
    plants.map((plant) => ({
      ...plant,
      flags: (plant.flags ?? []).map((flag) => {
        const copy = { ...flag };
        delete copy.note;
        return copy;
      }),
    }));
  assert.deepEqual(dropNotes(shipped), dropNotes(frozen));
  assert.equal(sha256(read("src/data/plants.json")), PLANTS_JSON_SHA256);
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
