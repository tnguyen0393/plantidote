import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fallbackNote } from "../src/lib/fallback-copy.ts";
import { score, type AnswerRecord, type PlantRecord, type TypeRecord } from "../src/lib/scorer.ts";

const root = path.resolve(import.meta.dirname, "..");

function readJson(rel: string) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

const questions = readJson("src/data/questions.json");
const types = readJson("src/data/types.json") as TypeRecord[];
const fixtures = readJson("src/data/fixtures.json") as PlantRecord[];
const expected = readJson("tests/expected.json") as {
  cases: {
    id: string;
    mode: "production" | "projected";
    plants: "fixtures" | PlantRecord[];
    answers: string[];
    expected: ReturnType<typeof score>;
  }[];
};

const answerMap: Record<string, AnswerRecord> = {};
for (const question of questions) {
  for (const answer of question.answers) answerMap[answer.id] = answer;
}

test("every fixture case matches the Python reference", () => {
  assert.ok(expected.cases.length >= 5);
  const fixtureCases = expected.cases.filter((item) => item.plants === "fixtures");
  assert.equal(fixtureCases.length, 5);
  for (const item of expected.cases) {
    const plants = item.plants === "fixtures" ? fixtures : item.plants;
    const actual = score(item.answers, plants, item.mode, answerMap, types);
    assert.deepStrictEqual(actual, item.expected, item.id);
  }
});

test("partial fixture note states the honest count and does not drop safety", () => {
  const item = expected.cases.find((entry) => entry.id === "ex_cat_cave_weekly");
  assert.ok(item);
  const result = score(item.answers, fixtures, "production", answerMap, types);
  const note = fallbackNote(result, fixtures);
  assert.ok(note);
  assert.match(note, /Tough room!/);
  assert.match(note, /Only 1 plant/);
  assert.match(note, /won't suggest ignoring the pet-safety bar/);
  assert.equal(result.top_plants.length, result.eligible_count);
  assert.doesNotMatch(note, /re-answer|ignore your pet/i);
});

test("catalog scoring fields match plants.json", () => {
  const plants = readJson("src/data/plants.json");
  const catalog = readJson("src/data/catalog.json");
  assert.equal(catalog.length, plants.length);
  for (const full of plants) {
    const slim = catalog.find((plant: { id: string }) => plant.id === full.id);
    assert.ok(slim, full.id);
    assert.equal(slim.care_level, full.care_level);
    assert.equal(slim.water_need, full.water_need);
    assert.equal(slim.space_class, full.space_class);
    assert.equal(slim.indoor_outdoor, full.indoor_outdoor);
    assert.equal(slim.humidity, full.humidity);
    assert.deepEqual(slim.light, full.light);
    assert.deepEqual(slim.pet_safety, full.pet_safety);
    assert.equal(slim.human_safety.humans, full.human_safety.humans);
    assert.equal(slim.image.src, `/${full.images[0].path}`);
    assert.equal(slim.image.attribution_text, full.images[0].attribution_text);
    assert.ok(fs.existsSync(path.join(root, "public", full.images[0].path)));
  }
});

test("answer tiles and characters exist", () => {
  const qIndex: Record<string, string> = {
    q_light: "q01",
    q_time: "q02",
    q_travel: "q03",
    q_pets: "q04",
    q_kids: "q05",
    q_place: "q06",
    q_space: "q07",
    q_air: "q08",
    q_love: "q09",
    q_weekend: "q10",
  };
  for (const question of questions) {
    for (const answer of question.answers) {
      const slug = answer.id.replace(/^a_/, "").replaceAll("_", "-");
      const file = path.join(root, "public/art/answers", `answer_${qIndex[question.id]}_${slug}.png`);
      assert.ok(fs.existsSync(file), file);
    }
  }
  for (const slug of [
    "low-key-legend",
    "jungle-romantic",
    "sun-worshipper",
    "cozy-homebody",
    "tiny-curator",
    "helicopter-plant-parent",
  ]) {
    assert.ok(fs.existsSync(path.join(root, "public/art/characters", `char_${slug}.png`)));
  }
});

function channel(hex: string, index: number): number {
  const value = parseInt(hex.slice(1 + index * 2, 3 + index * 2), 16) / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function contrast(a: string, b: string): number {
  const lum = (hex: string) => 0.2126 * channel(hex, 0) + 0.7152 * channel(hex, 1) + 0.0722 * channel(hex, 2);
  const [light, dark] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}

test("answer alt text matches answers_alt.json", () => {
  const alts = readJson("src/data/answers_alt.json") as Record<string, string>;
  const qIndex: Record<string, string> = {
    q_light: "q01",
    q_time: "q02",
    q_travel: "q03",
    q_pets: "q04",
    q_kids: "q05",
    q_place: "q06",
    q_space: "q07",
    q_air: "q08",
    q_love: "q09",
    q_weekend: "q10",
  };
  const seen = new Set<string>();
  for (const question of questions) {
    for (const answer of question.answers) {
      const slug = answer.id.replace(/^a_/, "").replaceAll("_", "-");
      const file = `answer_${qIndex[question.id]}_${slug}.png`;
      seen.add(file);
      assert.equal(answer.visual.alt, alts[file], file);
    }
  }
  assert.deepEqual([...seen].sort(), Object.keys(alts).sort());
});

test("text on type accents and site colors clears WCAG AA", () => {
  const art = readJson("src/data/art-types.json") as Record<
    string,
    { accent: { fill: string; dark: string; tint: string } }
  >;
  const pairs: [string, string, number][] = [
    ["#000000", "#F3F6ED", 4.5],
    ["#3D3E3B", "#F3F6ED", 4.5],
    ["#1A38CE", "#F3F6ED", 4.5],
    ["#F3F6ED", "#1A38CE", 4.5],
    ["#000000", "#E1ED63", 4.5],
    ["#000000", "#D4B6FF", 4.5],
    ["#1A38CE", "#D4B6FF", 3],
  ];
  for (const row of Object.values(art)) {
    pairs.push(["#F3F6ED", row.accent.dark, 4.5]);
    pairs.push(["#000000", row.accent.tint, 4.5]);
    pairs.push(["#000000", row.accent.fill, 4.5]);
  }
  for (const [fg, bg, min] of pairs) {
    const ratio = contrast(fg, bg);
    assert.ok(ratio >= min, `${fg} on ${bg} = ${ratio.toFixed(2)} < ${min}`);
  }
});
