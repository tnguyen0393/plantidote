import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { combine, failReasons, type AnswerRecord, type PlantRecord, type TypeRecord } from "../src/lib/scorer.ts";
import { combineV4, failReasonsV4, type AnswerRecord as AnswerV4, type TypeRecordV4 } from "../src/lib/scorer-v4.ts";

const root = path.resolve(import.meta.dirname, "..");

function readJson(rel: string) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

const SAFETY = ["indoor_only", "light", "travel", "pets", "kids", "space"];

function safety(reasons: string[]): string[] {
  return reasons.filter((reason) => reason !== "care_level" && reason !== "care_data");
}

const v3Questions = readJson("reference/python/questions.json");
const v4Questions = readJson("reference/python/v4/questions.v4.json");
const v3Types = readJson("reference/python/types.json") as TypeRecord[];
const v4Types = readJson("reference/python/v4/types.v4.json") as TypeRecordV4[];

function answerMap(questions: { answers: AnswerRecord[] }[]): Record<string, AnswerRecord> {
  const map: Record<string, AnswerRecord> = {};
  for (const question of questions) {
    for (const answer of question.answers) map[answer.id] = answer;
  }
  return map;
}

const map3 = answerMap(v3Questions);
const map4 = answerMap(v4Questions) as Record<string, AnswerV4>;
const byId = (questions: { id: string; answers: { id: string }[] }[]) =>
  Object.fromEntries(questions.map((question) => [question.id, question.answers.map((answer) => answer.id)]));
const q4 = byId(v4Questions);

const catalogs: [string, PlantRecord[]][] = [
  ["plants", readJson("src/data/plants.json")],
  ["catalog", readJson("src/data/catalog.json")],
  ["fixtures", readJson("src/data/fixtures.json")],
  ["fixtures_challenging", readJson("reference/python/v4/fixtures_challenging.json")],
];

test("v4 hard safety filters match unmodified v3.1 failReasons on the catalog and fixtures", () => {
  const hcKeys = [
    "provided_light",
    "allowed_water_needs",
    "requires_non_toxic_cats",
    "requires_non_toxic_dogs",
    "requires_non_toxic_humans",
    "max_size",
    "long_absence_tip",
    "indoor_only",
  ] as const;
  let checked = 0;
  for (const light of q4.q_light) {
    for (const travel of q4.q_travel) {
      for (const pets of q4.q_pets) {
        for (const kids of q4.q_kids) {
          for (const space of q4.q_space) {
            const path4 = [
              light,
              "a_time_none",
              "a_exp_new",
              travel,
              pets,
              kids,
              "a_place_desk",
              space,
              "a_air_skip",
              "a_love_space",
              "a_wk_trip",
            ];
            const path3 = [
              light,
              "a_time_lots",
              travel,
              pets,
              kids,
              "a_place_desk",
              space,
              "a_air_skip",
              "a_love_space",
              "a_wk_trip",
            ];
            const hc4 = combineV4(path4.map((id) => map4[id]), v4Types).hc;
            const hc3 = combine(path3.map((id) => map3[id]), v3Types.map((type) => type.id)).hc;
            for (const key of hcKeys) assert.deepEqual(hc4[key], hc3[key], `${light} ${key}`);
            for (const [name, plants] of catalogs) {
              for (const plant of plants) {
                const v4 = safety(failReasonsV4(plant, hc4, "production"));
                const v3 = safety(failReasons(plant, hc3, "production"));
                assert.deepEqual(v4, v3, `${name} ${plant.id} ${light}/${travel}/${pets}/${kids}/${space}`);
                assert.deepEqual(v4, v4.filter((reason) => SAFETY.includes(reason)));
                checked += 1;
              }
            }
          }
        }
      }
    }
  }
  assert.ok(checked > 576 * 40, String(checked));
});
