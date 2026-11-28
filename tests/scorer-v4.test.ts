import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import {
  score,
  softScoreV4,
  type AnswerRecord,
  type HardConstraintsV4,
  type PlantRecordV4,
  type TypeRecordV4,
} from "../src/lib/scorer-v4.ts";

const root = path.resolve(import.meta.dirname, "..");

function readJson(rel: string) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

const questions = readJson("reference/python/v4/questions.v4.json");
const types = readJson("reference/python/v4/types.v4.json") as TypeRecordV4[];
const expected = readJson("reference/python/v4/expected_v4.json") as {
  cases: {
    id: string;
    answers: string[];
    catalog: "fixtures" | "fixtures_empty_path" | "plants" | "plants_plus_synthetic_challenging";
    cfg?: { force_all_live?: boolean };
    expect: {
      result_type: string;
      status: string;
      eligible_count: number;
      plants: string[];
      top_plants: string[];
      picks: unknown;
      type_weights: Record<string, number>;
      type_weights_raw: Record<string, number>;
      inactive_routes: Record<string, string>;
      unlock_hints: unknown;
      data_errors_excluded: string[];
      long_absence_tip: boolean;
      long_absence_tip_message: string | null;
      care_appetite: string;
      family_cap_relaxed?: boolean;
    };
  }[];
};

const catalogs: Record<string, PlantRecordV4[]> = {
  fixtures: readJson("reference/python/fixtures.json"),
  fixtures_empty_path: readJson("reference/python/fixtures_empty_path.json"),
  plants: readJson("reference/python/v4/catalog_snapshot.json"),
  plants_plus_synthetic_challenging: [
    ...readJson("reference/python/v4/catalog_snapshot.json"),
    ...readJson("reference/python/v4/fixtures_challenging.json"),
  ],
};

const answerMap: Record<string, AnswerRecord> = {};
for (const question of questions) {
  for (const answer of question.answers) answerMap[answer.id] = answer;
}

const compared = [
  "result_type",
  "status",
  "eligible_count",
  "plants",
  "top_plants",
  "picks",
  "type_weights",
  "type_weights_raw",
  "inactive_routes",
  "unlock_hints",
  "data_errors_excluded",
  "long_absence_tip",
  "long_absence_tip_message",
] as const;

test("13 v4 golden cases match the reference on the spec fixtures", () => {
  assert.equal(expected.cases.length, 13);
  assert.equal(catalogs.plants.length, 30);
  for (const item of expected.cases) {
    const actual = score(item.answers, catalogs[item.catalog], "production", answerMap, types, item.cfg ?? {});
    for (const key of compared) {
      assert.deepEqual(actual[key], item.expect[key], `${item.id}.${key}`);
    }
    assert.equal(actual.combined_hard_constraints.care_appetite, item.expect.care_appetite, item.id);
    if (item.expect.family_cap_relaxed !== undefined) {
      assert.equal(actual.family_cap_relaxed, item.expect.family_cap_relaxed, item.id);
    }
  }
});

test("default scoring never assigns an inactive type and does not flip live", () => {
  const before = types.map((type) => type.live);
  const live = new Set(types.filter((type) => type.live !== false).map((type) => type.id));
  for (const item of expected.cases) {
    if (item.cfg?.force_all_live) continue;
    const actual = score(item.answers, catalogs[item.catalog], "production", answerMap, types, {});
    assert.ok(live.has(actual.result_type), item.id);
    assert.equal(actual.type_weights.bloom_chaser, 0);
    assert.equal(actual.type_weights.plant_nerd, 0);
  }
  assert.deepEqual(types.map((type) => type.live), before);
});

test("runtime questions and types are the v4 spec files", () => {
  assert.deepEqual(readJson("src/data/questions.json"), questions);
  assert.deepEqual(readJson("src/data/types.json"), types);
  const experience = questions.find((question: { id: string }) => question.id === "q_experience");
  assert.equal(experience.prompt, "Your plant track record, no judgment:");
  assert.deepEqual(
    experience.answers.map((answer: { id: string }) => answer.id),
    ["a_exp_new", "a_exp_some", "a_exp_fussy", "a_exp_propagate"],
  );
});

test("v4 counts the collector tag and the live catalog still matches v3.1 hard filters", () => {
  const live = readJson("src/data/plants.json") as PlantRecordV4[];
  assert.equal(live.length, 47);
  const tagged = live.filter((plant) => plant.personality_tags?.includes("collector"));
  assert.ok(tagged.length > 0);
  const sample = tagged[0];
  const bare = {
    ...sample,
    personality_tags: (sample.personality_tags ?? []).filter((tag) => tag !== "collector"),
  };
  const hc = { care_appetite: "easy" } as HardConstraintsV4;
  const weights = { collector: 2 };
  assert.ok(
    softScoreV4(sample as PlantRecordV4 & { care_level: "easy" | "moderate" | "challenging" }, weights, types[0].id, null, types, hc) >
      softScoreV4(bare as PlantRecordV4 & { care_level: "easy" | "moderate" | "challenging" }, weights, types[0].id, null, types, hc),
  );
});

test("a missing care level is excluded and is not an unlock tip", () => {
  const plants = catalogs.plants_plus_synthetic_challenging;
  const answers = [
    "a_light_direct",
    "a_time_all",
    "a_exp_propagate",
    "a_travel_never",
    "a_pets_none",
    "a_kids_no",
    "a_place_sill",
    "a_space_loft",
    "a_air_normal",
    "a_love_smother",
    "a_wk_market",
  ];
  const result = score(answers, plants, "production", answerMap, types);
  assert.ok(result.data_errors_excluded.includes("synthetic-missing-care"));
  assert.equal(result.plants.includes("synthetic-missing-care"), false);
  assert.equal(result.limiting_constraints.some((item) => item.id === "care_data"), false);
  assert.equal(result.unlock_hints.some((hint) => hint.filter === "care_level" || hint.filter === "care_data"), false);
});
