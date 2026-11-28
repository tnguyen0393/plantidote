import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fallbackNote } from "../src/lib/fallback-copy.ts";
import { TYPE_SLUGS, answerArt, answerImage } from "../src/lib/site.ts";
import {
  ELIGIBLE_COUNT_TEMPLATES,
  UNLOCK_TIP_TEMPLATES,
  score,
  softScore,
  type AnswerRecord,
  type PlantRecord,
  type TypeRecord,
} from "../src/lib/scorer.ts";

const root = path.resolve(import.meta.dirname, "..");

function readJson(rel: string) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

// v3.1 golden cases and the challenging-plant exclusion stay on the v3 module.
// Runtime questions and types are spec v4 and are not what this file scores.
const questions = readJson("reference/python/questions.json");
const types = readJson("reference/python/types.json") as TypeRecord[];
const fixtures = readJson("src/data/fixtures.json") as PlantRecord[];
const emptyPath = readJson("reference/python/fixtures_empty_path.json") as PlantRecord[];
const expected = readJson("tests/expected.json") as {
  cases: {
    id: string;
    mode: "production" | "projected";
    plants: "fixtures" | "fixtures_empty_path" | PlantRecord[];
    answers: string[];
    expected: ReturnType<typeof score>;
  }[];
};

const answerMap: Record<string, AnswerRecord> = {};
for (const question of questions) {
  for (const answer of question.answers) answerMap[answer.id] = answer;
}

test("every fixture case matches the Python reference", () => {
  assert.ok(expected.cases.some((item) => item.id === "ex_tough_room_empty"));
  assert.ok(expected.cases.some((item) => item.id === "ex_tough_room_partial_nomad"));
  for (const item of expected.cases) {
    const plants =
      item.plants === "fixtures"
        ? fixtures
        : item.plants === "fixtures_empty_path"
          ? emptyPath
          : item.plants;
    const actual = score(item.answers, plants, item.mode, answerMap, types);
    assert.deepStrictEqual(actual, item.expected, item.id);
  }
});

test("partial fixture note states the honest count and does not drop safety", () => {
  const item = expected.cases.find((entry) => entry.id === "ex_cat_cave_weekly");
  assert.ok(item);
  const result = score(item.answers, fixtures, "production", answerMap, types);
  const note = fallbackNote(result);
  assert.ok(note);
  assert.match(note, /Tough room!/);
  assert.match(note, /Only 1 plant is safely pet-friendly/);
  assert.match(note, /1 plant that already meets your other must-haves/);
  assert.doesNotMatch(note, /1 plants/);
  assert.match(note, /won't suggest ignoring the pet-safety bar/);
  assert.equal(result.top_plants.length, result.eligible_count);
  assert.doesNotMatch(note, /re-answer|ignore your pet/i);
});

test("v3.1 scorer still excludes challenging plants", () => {
  const challenging = ["gloxinia", "babys-tears", "string-of-pearls"];
  const permissive = [
    "a_light_direct",
    "a_time_all",
    "a_travel_never",
    "a_pets_none",
    "a_kids_no",
    "a_place_sill",
    "a_space_loft",
    "a_air_normal",
    "a_love_smother",
    "a_wk_market",
  ];
  const withKidsAndPets = [
    "a_light_direct",
    "a_time_all",
    "a_travel_never",
    "a_pets_zoo",
    "a_kids_yes",
    "a_place_sill",
    "a_space_loft",
    "a_air_normal",
    "a_love_smother",
    "a_wk_market",
  ];
  for (const rel of ["src/data/plants.json", "src/data/catalog.json"]) {
    const plants = readJson(rel) as PlantRecord[];
    for (const id of challenging) {
      const plant = plants.find((item) => item.id === id);
      assert.ok(plant, `${rel} ${id}`);
      assert.equal(plant.care_level, "challenging", id);
    }
    for (const answers of [permissive, withKidsAndPets]) {
      const result = score(answers, plants, "production", answerMap, types);
      for (const id of challenging) {
        assert.equal(result.plants.includes(id), false, `${rel} ${id}`);
        assert.equal(result.top_plants.includes(id), false, `${rel} ${id}`);
      }
    }
  }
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

test("prayer-plant fail-closed pet toxicity stays out of pet paths", () => {
  const plants = readJson("src/data/plants.json") as PlantRecord[];
  const prayer = plants.find((plant) => plant.id === "prayer-plant");
  assert.ok(prayer);
  assert.equal(prayer.pet_safety?.cats, "toxic");
  assert.equal(prayer.pet_safety?.dogs, "toxic");
  const permissive = [
    "a_light_direct",
    "a_time_all",
    "a_travel_never",
    "a_pets_none",
    "a_kids_no",
    "a_place_sill",
    "a_space_loft",
    "a_air_normal",
    "a_love_smother",
    "a_wk_market",
  ];
  const withCat = permissive.map((id) => (id === "a_pets_none" ? "a_pets_cat" : id));
  const withDog = permissive.map((id) => (id === "a_pets_none" ? "a_pets_dog" : id));
  const withBoth = permissive.map((id) => (id === "a_pets_none" ? "a_pets_zoo" : id));
  assert.equal(score(permissive, [prayer], "production", answerMap, types).plants.includes("prayer-plant"), true);
  for (const answers of [withCat, withDog, withBoth]) {
    const result = score(answers, [prayer], "production", answerMap, types);
    assert.equal(result.eligible_count, 0);
    assert.equal(result.plants.includes("prayer-plant"), false);
  }
  for (const rel of ["src/data/plants.json", "src/data/catalog.json"]) {
    const catalog = readJson(rel) as PlantRecord[];
    for (const answers of [withCat, withDog, withBoth]) {
      const result = score(answers, catalog, "production", answerMap, types);
      assert.equal(result.plants.includes("prayer-plant"), false, rel);
      assert.equal(result.top_plants.includes("prayer-plant"), false, rel);
    }
  }
});

test("scorer ignores safety basis fields", () => {
  const plants = readJson("src/data/plants.json") as PlantRecord[];
  const withBasis = plants.map((plant) => ({
    ...plant,
    pet_safety: plant.pet_safety
      ? {
          ...plant.pet_safety,
          cats_basis: "fail_closed_default" as const,
          dogs_basis: "sourced" as const,
        }
      : plant.pet_safety,
    human_safety: plant.human_safety
      ? { ...plant.human_safety, basis: "fail_closed_default" as const }
      : plant.human_safety,
  }));
  const answers = [
    "a_light_direct",
    "a_time_all",
    "a_travel_never",
    "a_pets_zoo",
    "a_kids_yes",
    "a_place_sill",
    "a_space_loft",
    "a_air_normal",
    "a_love_smother",
    "a_wk_market",
  ];
  assert.deepStrictEqual(
    score(answers, withBasis, "production", answerMap, types),
    score(answers, plants, "production", answerMap, types),
  );
});

test("answer tiles and characters exist", () => {
  for (const question of questions) {
    for (const answer of question.answers) {
      const src = answerImage(answer.id);
      assert.equal(src.includes("undefined"), false, answer.id);
      assert.ok(fs.existsSync(path.join(root, "public", src.slice(1))), src);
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
  const seen = new Set<string>();
  for (const question of questions) {
    for (const answer of question.answers) {
      const art = answerArt(answer.id);
      seen.add(art.file);
      assert.equal(answer.visual.alt, alts[art.file], answer.id);
      assert.equal(answer.visual.alt, art.alt, answer.id);
      assert.equal(answerImage(answer.id), `/art/answers/${art.file}`);
    }
  }
  assert.equal(Object.keys(alts).length, 42);
  const extra = Object.keys(alts).filter((file) => !seen.has(file)).sort();
  assert.deepEqual(extra, [
    "answer_q03_exp-fussy.png",
    "answer_q03_exp-new.png",
    "answer_q03_exp-propagate.png",
    "answer_q03_exp-some.png",
  ]);
  for (const file of Object.keys(alts)) {
    assert.ok(fs.existsSync(path.join(root, "public/art/answers", file)), file);
  }
  for (const id of ["a_exp_new", "a_exp_some", "a_exp_fussy", "a_exp_propagate"]) {
    assert.ok(fs.existsSync(path.join(root, "public", answerImage(id).slice(1))), id);
  }
});

test("count templates match quiz spec v3.1", () => {
  const spec = readJson("reference/quiz-spec.v3.1.json") as {
    scoring: { step_6_fallback: { wording: { unlock_tip_templates: unknown; eligible_count_templates: unknown } } };
  };
  const wording = spec.scoring.step_6_fallback.wording;
  assert.deepEqual(UNLOCK_TIP_TEMPLATES, wording.unlock_tip_templates);
  assert.deepEqual(ELIGIBLE_COUNT_TEMPLATES, wording.eligible_count_templates);
  const empty = expected.cases.find((item) => item.id === "ex_tough_room_empty");
  assert.ok(empty);
  assert.equal(empty.plants, "fixtures_empty_path");
  assert.equal(empty.expected.status, "tough_room_empty");
  assert.deepEqual(empty.expected.plants, []);
  const nomad = expected.cases.find((item) => item.id === "ex_tough_room_partial_nomad");
  assert.ok(nomad);
  assert.equal(nomad.expected.status, "tough_room_partial");
  assert.equal(nomad.expected.eligible_count, 1);
});

test("unknown personality tags such as collector do not change v3.1 scores", () => {
  const plants = readJson("src/data/plants.json") as PlantRecord[];
  const tagged = plants.filter((plant) => plant.personality_tags?.includes("collector"));
  assert.equal(tagged.length, 6);
  const strip = (list: PlantRecord[]) =>
    list.map((plant) => ({
      ...plant,
      personality_tags: (plant.personality_tags ?? []).filter(
        (tag) => tag !== "collector" && tag !== "not_a_real_tag",
      ),
    }));
  const answers = [
    "a_light_direct",
    "a_time_all",
    "a_travel_never",
    "a_pets_none",
    "a_kids_no",
    "a_place_sill",
    "a_space_loft",
    "a_air_normal",
    "a_love_smother",
    "a_wk_market",
  ];
  const withUnknown = plants.map((plant) =>
    plant.personality_tags?.includes("collector")
      ? { ...plant, personality_tags: [...(plant.personality_tags ?? []), "not_a_real_tag"] }
      : plant,
  );
  assert.deepEqual(
    score(answers, withUnknown, "production", answerMap, types),
    score(answers, strip(plants), "production", answerMap, types),
  );
  const sample = tagged[0];
  const weights = { collector: 9, not_a_real_tag: 4, low_maintenance: 3 };
  const bare = {
    ...sample,
    personality_tags: (sample.personality_tags ?? []).filter((tag) => tag !== "collector"),
  };
  const extra = {
    ...sample,
    personality_tags: [...(sample.personality_tags ?? []), "not_a_real_tag"],
  };
  assert.equal(
    softScore(extra, weights, "low_key_legend", "average", types),
    softScore(bare, weights, "low_key_legend", "average", types),
  );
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
    pairs.push([row.accent.dark, "#F3F6ED", 4.5]);
    pairs.push(["#000000", row.accent.tint, 4.5]);
    pairs.push(["#000000", row.accent.fill, 4.5]);
  }
  for (const [fg, bg, min] of pairs) {
    const ratio = contrast(fg, bg);
    assert.ok(ratio >= min, `${fg} on ${bg} = ${ratio.toFixed(2)} < ${min}`);
  }
});

test("v4 art is on the site and the two new types stay inactive", () => {
  assert.equal(TYPE_SLUGS.bloom_chaser, undefined);
  assert.equal(TYPE_SLUGS.plant_nerd, undefined);
  const runtimeTypes = readJson("src/data/types.json") as { id: string; live?: boolean }[];
  for (const id of ["bloom_chaser", "plant_nerd"]) {
    assert.equal(runtimeTypes.find((type) => type.id === id)?.live, false);
  }
  const questionsText = fs.readFileSync(path.join(root, "src/data/questions.json"), "utf8");
  assert.equal(questionsText.includes("q_experience"), true);

  const art = readJson("src/data/art-types.json") as Record<
    string,
    { art_alt?: string; card_alt?: string; character_alt?: string; spec_source?: string }
  >;
  assert.deepEqual(Object.keys(art), [
    "low-key-legend",
    "jungle-romantic",
    "sun-worshipper",
    "cozy-homebody",
    "tiny-curator",
    "helicopter-plant-parent",
    "bloom-chaser",
    "plant-nerd",
  ]);
  for (const slug of Object.keys(art)) {
    assert.equal(typeof art[slug].art_alt, "string", slug);
    assert.equal(typeof art[slug].card_alt, "string", slug);
    assert.equal(art[slug].character_alt, undefined, slug);
  }
  for (const slug of ["bloom-chaser", "plant-nerd"]) {
    assert.match(art[slug].spec_source ?? "", /v4/);
    for (const name of [`char_${slug}.png`, `char_${slug}_512.png`, `char_${slug}_256.png`, `char_${slug}.svg`]) {
      assert.ok(fs.existsSync(path.join(root, "public/art/characters", name)), name);
    }
    for (const name of [`card_${slug}_og.png`, `card_${slug}_square.png`]) {
      assert.ok(fs.existsSync(path.join(root, "public/art/cards", name)), name);
    }
  }
  const quizSrc = fs.readFileSync(path.join(root, "src/components/Quiz.tsx"), "utf8");
  assert.equal(quizSrc.includes("answerImage(answer.id)"), true);
  assert.equal(quizSrc.includes("q0"), false);
  const tileNames = fs.readdirSync(path.join(root, "public/art/answers"));
  assert.equal(tileNames.some((name) => name.startsWith("answer_q03_travel")), false);
  assert.equal(tileNames.some((name) => name.startsWith("answer_q10_wk")), false);
  assert.equal(tileNames.filter((name) => name.startsWith("answer_q03_")).length, 4);
});
