import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { parseResultUrl, resolveResultUrl, canonicalResultUrl } from "../src/lib/resolve-v41.ts";
import { safetyLabel } from "../src/lib/safety-label.ts";
import { penaltyMilli, scoreV41, seedHex, sha256Hex, type PenaltyTable } from "../src/lib/scorer-v41.ts";
import { combineV4, failReasonsV4, type AnswerRecord, type PlantRecordV4, type TypeRecordV4 } from "../src/lib/scorer-v4.ts";

const root = path.resolve(import.meta.dirname, "..");

function readJson(rel: string) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

const questions = readJson("src/data/questions.json") as { answers: { id: string }[] }[];
const types = readJson("src/data/types.json") as TypeRecordV4[];
const plants = readJson("src/data/plants.json") as PlantRecordV4[];
const catalog = readJson("src/data/catalog.json") as PlantRecordV4[];
const penalty = readJson("src/data/penalty/b5h-53.json") as PenaltyTable;
const expected = readJson("tests/expected_v41.json") as {
  penalty_sha256: string;
  seed_test_vectors: { message: string; sha256_hex: string; a?: string; r?: number; plant_id?: string }[];
  penalty_formula_test_vectors: { count: number; max_count: number; penalty_milli: number }[];
  cases: {
    id: string;
    url: string;
    answers: string[];
    expected: {
      plants: string[];
      result_type: string;
      status: string;
      eligible_count: number;
      care_levels?: string[];
      adjusted_milli?: Record<string, number>;
      retake_exhausted: boolean | null;
      retake_new_count: number | null;
      legacy_rescored: boolean;
      url_notices: string[];
      next_retake_has_new: boolean;
      next_retake_new_count: number;
      bloom_slot: string | null;
    };
  }[];
};

const familyById = Object.fromEntries(plants.map((plant) => [plant.id, plant.family]));
const catalogPlants = catalog.map((plant) => ({ ...plant, family: familyById[plant.id] })) as PlantRecordV4[];

const answerMap: Record<string, AnswerRecord> = {};
for (const question of questions) {
  for (const answer of question.answers) answerMap[answer.id] = answer as AnswerRecord;
}

const input = { plants, questions, types, answerMap, penalty };

test("v4.1 seed test vectors", async () => {
  assert.equal(expected.seed_test_vectors.length, 4);
  for (const vector of expected.seed_test_vectors) {
    assert.equal(await sha256Hex(vector.message), vector.sha256_hex, vector.message);
    if (vector.plant_id !== undefined && vector.a !== undefined && vector.r !== undefined) {
      assert.equal(await seedHex(vector.a.split(","), vector.r, vector.plant_id), vector.sha256_hex);
    }
  }
});

test("v4.1 penalty formula test vectors", () => {
  assert.equal(expected.penalty_formula_test_vectors.length, 6);
  for (const vector of expected.penalty_formula_test_vectors) {
    assert.equal(penaltyMilli(vector.count, vector.max_count), vector.penalty_milli);
  }
  assert.equal(penalty.catalog_version, "b5h-53");
});

test("v4.1 golden cases", async () => {
  assert.equal(expected.cases.length, 19);
  let passed = 0;
  for (const item of expected.cases) {
    const resolved = await resolveResultUrl(item.url, input);
    assert.equal(resolved.kind, "ok", item.id);
    if (resolved.kind !== "ok") continue;
    const result = resolved.result;
    assert.equal(resolved.scorer, "v4.1", item.id);
    assert.equal(resolved.catalog_version, "b5h-53", item.id);
    assert.deepEqual(result.plants, item.expected.plants, item.id);
    assert.equal(result.result_type, item.expected.result_type, item.id);
    assert.equal(result.status, item.expected.status, item.id);
    assert.equal(result.eligible_count, item.expected.eligible_count, item.id);
    assert.deepEqual(
      result.picks.map((pick) => pick.care_level),
      item.expected.care_levels,
      item.id,
    );
    if (item.expected.adjusted_milli) {
      assert.deepEqual(result.adjusted_milli, item.expected.adjusted_milli, item.id);
      for (const value of Object.values(result.adjusted_milli ?? {})) {
        assert.equal(Number.isInteger(value), true, item.id);
      }
    }
    if (item.expected.retake_exhausted !== null) {
      assert.equal(result.retake_exhausted, item.expected.retake_exhausted, item.id);
    }
    assert.equal(result.retake_new_count, item.expected.retake_new_count, `${item.id} retake_new_count`);
    assert.equal(resolved.legacy_rescored, item.expected.legacy_rescored, `${item.id} legacy_rescored`);
    assert.deepEqual(resolved.notices, item.expected.url_notices, `${item.id} url_notices`);
    assert.equal(result.next_retake_has_new, item.expected.next_retake_has_new, `${item.id} next_retake_has_new`);
    assert.equal(result.next_retake_new_count, item.expected.next_retake_new_count, `${item.id} next_retake_new_count`);
    assert.equal(result.bloom_slot, item.expected.bloom_slot, `${item.id} bloom_slot`);
    assert.equal(result.result_type === "bloom_chaser", false, item.id);
    assert.equal(result.result_type === "plant_nerd", false, item.id);
    const fromCatalog = await resolveResultUrl(item.url, { ...input, plants: catalogPlants });
    assert.equal(fromCatalog.kind, "ok", item.id);
    if (fromCatalog.kind === "ok") {
      assert.deepEqual(fromCatalog.result.plants, result.plants, `${item.id} catalog`);
    }
    passed += 1;
  }
  assert.equal(passed, 19);
});

test("v4.1 URL parse rules, including r=150 and r=abc", () => {
  const a = expected.cases[0].answers.join(",");
  const base = `/result/x/?a=${a}`;
  let parsed = parseResultUrl(base, questions);
  assert.deepEqual(
    parsed.kind === "ok" ? [parsed.legacy_rescored, parsed.r, parsed.notices] : parsed,
    [true, 0, []],
  );
  parsed = parseResultUrl(`${base}&r=4`, questions);
  assert.deepEqual(
    parsed.kind === "ok" ? [parsed.legacy_rescored, parsed.r, parsed.notices] : parsed,
    [true, 0, ["no_v_r_ignored"]],
  );
  parsed = parseResultUrl(`${base}&v=4.1&c=b5h-53&r=07`, questions);
  assert.deepEqual(
    parsed.kind === "ok" ? [parsed.legacy_rescored, parsed.r, parsed.notices] : parsed,
    [false, 0, ["bad_r_used_0"]],
  );
  parsed = parseResultUrl(`${base}&v=4.1&c=b5h-53&r=-1`, questions);
  assert.deepEqual(parsed.kind === "ok" ? [parsed.r, parsed.notices] : parsed, [0, ["bad_r_used_0"]]);
  for (const bad of ["r=1.5", "r=abc", "r=", "r=%2B1"]) {
    const row = parseResultUrl(`${base}&v=4.1&c=b5h-53&${bad}`, questions);
    assert.equal(row.kind === "ok" ? row.r : row.kind, 0, bad);
    assert.deepEqual(row.kind === "ok" ? row.notices : [], ["bad_r_used_0"], bad);
  }
  parsed = parseResultUrl(`${base}&v=4.1&c=b5h-53&r=100`, questions);
  assert.deepEqual(parsed.kind === "ok" ? [parsed.r, parsed.notices] : parsed, [99, ["r_clamped_to_99"]]);
  parsed = parseResultUrl(`${base}&v=4.1&c=b5h-53&r=150`, questions);
  assert.deepEqual(parsed.kind === "ok" ? [parsed.r, parsed.notices] : parsed, [99, ["r_clamped_to_99"]]);
  parsed = parseResultUrl(`${base}&v=4.1&c=b5h-53&r=99999`, questions);
  assert.equal(parsed.kind === "ok" ? parsed.r : -1, 99);
  assert.deepEqual(parsed.kind === "ok" ? parsed.notices : parsed, ["r_clamped_to_99"]);
  parsed = parseResultUrl(`${base}&v=4.1&c=b5h-53&r=99`, questions);
  assert.equal(parsed.kind === "ok" ? parsed.r : -1, 99);
  assert.deepEqual(parsed.kind === "ok" ? parsed.notices : parsed, []);
  parsed = parseResultUrl(`${base}&v=4.1&c=zzz`, questions);
  assert.deepEqual(
    parsed.kind === "ok" ? [parsed.legacy_rescored, parsed.notices] : parsed,
    [true, ["c_not_current_used_current"]],
  );
  parsed = parseResultUrl(`${base}&v=4.1`, questions);
  assert.deepEqual(
    parsed.kind === "ok" ? [parsed.legacy_rescored, parsed.notices] : parsed,
    [true, ["c_missing_used_current"]],
  );
  parsed = parseResultUrl(`${base}&v=4.1&c=b5h-53`, questions);
  assert.deepEqual(parsed.kind === "ok" ? [parsed.legacy_rescored, parsed.notices] : parsed, [false, []]);
  assert.equal(parseResultUrl(`${base}&v=9`, questions).kind, "invalid");
  assert.equal(parseResultUrl(`/result/x/?a=${a.split(",").slice(0, 10).join(",")}`, questions).kind, "invalid");
  assert.equal(parseResultUrl("/result/x/", questions).kind, "empty");
  assert.equal(canonicalResultUrl("cozy-homebody", expected.cases[0].answers, 0), `${base.replace("/result/x/", "/result/cozy-homebody/")}&v=4.1&c=b5h-53`);
  assert.equal(canonicalResultUrl("cozy-homebody", expected.cases[0].answers, 2).endsWith("&r=2"), true);
});

test("v4.1 scorer rejects r outside 0..99 and r=99 has no next retake", async () => {
  const answers = expected.cases[0].answers;
  await assert.rejects(() => scoreV41(answers, plants, "production", answerMap, types, penalty, 100), /0\.\.99/);
  await assert.rejects(() => scoreV41(answers, plants, "production", answerMap, types, penalty, -1), /0\.\.99/);
  const atCap = await scoreV41(answers, plants, "production", answerMap, types, penalty, 99);
  assert.equal(atCap.next_retake_has_new, false);
  assert.equal(atCap.next_retake_new_count, 0);
  const clamped = await resolveResultUrl(
    `/result/x/?a=${answers.join(",")}&v=4.1&c=b5h-53&r=150`,
    input,
  );
  assert.equal(clamped.kind, "ok");
  if (clamped.kind === "ok") {
    assert.deepEqual(clamped.result.plants, atCap.plants);
    assert.deepEqual(clamped.notices, ["r_clamped_to_99"]);
  }
});

test("G11 fail_closed_default is filtered as toxic and is never labeled safe", async () => {
  const shownCase = expected.cases.find((item) => item.id === "G11_fail_closed_default_shown");
  const kidsCase = expected.cases.find((item) => item.id === "G12_fail_closed_default_excluded");
  assert.ok(shownCase);
  assert.ok(kidsCase);
  const shown = await resolveResultUrl(shownCase.url, input);
  const excluded = await resolveResultUrl(kidsCase.url, input);
  assert.equal(shown.kind, "ok");
  assert.equal(excluded.kind, "ok");
  if (shown.kind !== "ok" || excluded.kind !== "ok") return;
  const { hc } = combineV4(
    kidsCase.answers.map((id) => answerMap[id]),
    types,
  );
  const flagged = shownCase.expected.plants.filter((id) => {
    const plant = plants.find((row) => row.id === id);
    return plant?.human_safety?.basis === "fail_closed_default";
  });
  assert.ok(flagged.length > 0);
  for (const id of flagged) {
    const plant = plants.find((row) => row.id === id);
    assert.ok(plant);
    assert.equal(plant.human_safety?.humans, "toxic");
    const label = safetyLabel("kids", plant.human_safety);
    assert.equal(label.text, "Kid safety not confirmed");
    assert.equal(label.verdict, "toxic");
    assert.notEqual(label.text, "Kid-safe");
    assert.equal(shown.result.plants.includes(id), true, id);
    assert.equal(excluded.result.plants.includes(id), false, id);
    assert.equal(failReasonsV4(plant, hc, "production").includes("kids"), true, id);
  }
});

test("v4.1 scorer source does not contain hard-filter logic", () => {
  const src = fs.readFileSync(path.join(root, "src/lib/scorer-v41.ts"), "utf8");
  for (const word of ["requires_non_toxic", "allowed_water_needs", "user_light", "max_size", "pet_safety", "human_safety"]) {
    assert.equal(src.includes(word), false, word);
  }
});
