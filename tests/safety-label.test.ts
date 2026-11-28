import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { safetyLabel, safetyVerdict, type SafetyLabel } from "../src/lib/safety-label.ts";

const VALUES = ["toxic", "non_toxic", null, undefined, "unknown", "", "safe"] as const;
const BASES = ["sourced", "fail_closed_default", null, undefined, "other"] as const;

type Value = (typeof VALUES)[number];
type Basis = (typeof BASES)[number];

function expectKid(humans: Value, basis: Basis): Pick<SafetyLabel, "text" | "tone" | "verdict"> {
  if (humans === "non_toxic") return { text: "Kid-safe", tone: "default", verdict: "safe" };
  if (humans === "toxic") {
    if (basis === "fail_closed_default") {
      return { text: "Kid safety not confirmed", tone: "neutral", verdict: "toxic" };
    }
    return { text: "Caution: toxic to kids", tone: "caution", verdict: "toxic" };
  }
  return { text: "Kids: Safety unknown", tone: "neutral", verdict: "unknown" };
}

function expectPet(
  cats: Value,
  dogs: Value,
  catsBasis: Basis,
  dogsBasis: Basis,
): Pick<SafetyLabel, "text" | "tone" | "verdict"> {
  const toxic = cats === "toxic" || dogs === "toxic";
  const bothClear = cats === "non_toxic" && dogs === "non_toxic";
  if (!toxic && bothClear) return { text: "Pet-safe", tone: "default", verdict: "safe" };
  if (toxic) {
    const bases: Basis[] = [];
    if (cats === "toxic") bases.push(catsBasis);
    if (dogs === "toxic") bases.push(dogsBasis);
    if (bases.length > 0 && bases.every((basis) => basis === "fail_closed_default")) {
      return { text: "Pet safety not confirmed", tone: "neutral", verdict: "toxic" };
    }
    return { text: "Caution: toxic to pets", tone: "caution", verdict: "toxic" };
  }
  return { text: "Pets: Safety unknown", tone: "neutral", verdict: "unknown" };
}

function assertBadge(label: SafetyLabel) {
  if (label.tone === "caution") assert.equal(label.className, "chip chip-caution");
  else if (label.tone === "neutral") assert.equal(label.className, "chip chip-unknown");
  else assert.equal(label.className, "chip");
  assert.equal(/lime|lavender|#e1ed63|#d4b6ff/i.test(label.className), false);
  if (/\bsafe\b/i.test(label.text)) {
    assert.equal(label.verdict, "safe");
    assert.ok(label.text === "Kid-safe" || label.text === "Pet-safe");
  }
}

test("affirmative non_toxic is safe", () => {
  assert.equal(safetyVerdict("non_toxic"), "safe");
  assert.equal(safetyVerdict(["non_toxic", "non_toxic"]), "safe");
});

test("toxic is toxic, even when another value is non_toxic or missing", () => {
  assert.equal(safetyVerdict("toxic"), "toxic");
  assert.equal(safetyVerdict(["non_toxic", "toxic"]), "toxic");
  assert.equal(safetyVerdict(["toxic", undefined]), "toxic");
  assert.equal(safetyVerdict([null, "toxic"]), "toxic");
});

test("unknown tokens are not safe", () => {
  assert.equal(safetyVerdict(null), "unknown");
  assert.equal(safetyVerdict("unknown"), "unknown");
  assert.equal(safetyVerdict("safe"), "unknown");
  assert.equal(safetyVerdict(""), "unknown");
  assert.equal(safetyVerdict(["non_toxic", null]), "unknown");
  assert.equal(safetyVerdict(["non_toxic", "unknown"]), "unknown");
});

test("missing values are not safe", () => {
  assert.equal(safetyVerdict(undefined), "unknown");
  assert.equal(safetyVerdict([]), "unknown");
  assert.equal(safetyVerdict(["non_toxic", undefined]), "unknown");
});

test("every kid value and basis combination", () => {
  for (const humans of VALUES) {
    for (const basis of BASES) {
      const label = safetyLabel("kids", { humans, basis });
      const expected = expectKid(humans, basis);
      assert.deepEqual(
        { text: label.text, tone: label.tone, verdict: label.verdict },
        expected,
        JSON.stringify({ humans, basis }),
      );
      assertBadge(label);
      assert.equal(label.verdict, safetyVerdict(humans));
      if (label.text === "Kid-safe") assert.equal(humans, "non_toxic");
    }
  }
});

test("every pet value and per-animal basis combination", () => {
  for (const cats of VALUES) {
    for (const dogs of VALUES) {
      for (const catsBasis of BASES) {
        for (const dogsBasis of BASES) {
          const label = safetyLabel("pets", {
            cats,
            dogs,
            cats_basis: catsBasis,
            dogs_basis: dogsBasis,
          });
          const expected = expectPet(cats, dogs, catsBasis, dogsBasis);
          assert.deepEqual(
            { text: label.text, tone: label.tone, verdict: label.verdict },
            expected,
            JSON.stringify({ cats, dogs, catsBasis, dogsBasis }),
          );
          assertBadge(label);
          assert.equal(label.verdict, safetyVerdict([cats, dogs]));
          if (label.text === "Pet-safe") {
            assert.equal(cats, "non_toxic");
            assert.equal(dogs, "non_toxic");
          }
        }
      }
    }
  }
});

test("missing safety objects stay on the unknown wording", () => {
  assert.equal(safetyLabel("kids", null).text, "Kids: Safety unknown");
  assert.equal(safetyLabel("kids", undefined).text, "Kids: Safety unknown");
  assert.equal(safetyLabel("kids", {}).text, "Kids: Safety unknown");
  assert.equal(safetyLabel("pets", null).text, "Pets: Safety unknown");
  assert.equal(safetyLabel("pets", undefined).text, "Pets: Safety unknown");
  assert.equal(safetyLabel("pets", {}).text, "Pets: Safety unknown");
  assert.equal(safetyLabel("pets", { cats: "non_toxic" }).text, "Pets: Safety unknown");
  assert.equal(safetyLabel("pets", { dogs: "non_toxic" }).text, "Pets: Safety unknown");
});

test("pet labels read cats_basis and dogs_basis, not a shared basis", () => {
  assert.equal(
    safetyLabel("pets", { cats: "toxic", dogs: "toxic", basis: "fail_closed_default" }).text,
    "Caution: toxic to pets",
  );
  assert.equal(
    safetyLabel("pets", {
      cats: "toxic",
      dogs: "non_toxic",
      cats_basis: "fail_closed_default",
      dogs_basis: "sourced",
    }).text,
    "Pet safety not confirmed",
  );
  assert.equal(
    safetyLabel("pets", {
      cats: "non_toxic",
      dogs: "toxic",
      cats_basis: "fail_closed_default",
      dogs_basis: "sourced",
    }).text,
    "Caution: toxic to pets",
  );
  assert.equal(
    safetyLabel("pets", {
      cats: "toxic",
      dogs: "toxic",
      cats_basis: "sourced",
      dogs_basis: "fail_closed_default",
    }).text,
    "Caution: toxic to pets",
  );
  assert.equal(
    safetyLabel("pets", {
      cats: "toxic",
      dogs: "toxic",
      cats_basis: "fail_closed_default",
    }).text,
    "Caution: toxic to pets",
  );
  assert.equal(
    safetyLabel("kids", { humans: "toxic", cats_basis: "fail_closed_default" }).text,
    "Caution: toxic to kids",
  );
});

test("v2.2 basis fields use the not-confirmed wording only for fail_closed_default", () => {
  const plants = JSON.parse(
    fs.readFileSync(path.join(import.meta.dirname, "../src/data/plants.json"), "utf8"),
  ) as {
    id: string;
    human_safety?: object | null;
    pet_safety?: object | null;
  }[];
  const byId = new Map(plants.map((plant) => [plant.id, plant]));
  const kidDefaults = [
    "emerald-ripple-peperomia",
    "red-edged-peperomia",
    "watermelon-peperomia",
    "zebra-haworthia",
  ];
  for (const id of kidDefaults) {
    const plant = byId.get(id);
    assert.ok(plant, id);
    assert.equal(safetyLabel("kids", plant.human_safety).text, "Kid safety not confirmed");
    assert.equal(safetyLabel("pets", plant.pet_safety).text, "Pet-safe");
  }
  const prayer = byId.get("prayer-plant");
  assert.ok(prayer);
  assert.equal(safetyLabel("pets", prayer.pet_safety).text, "Pet safety not confirmed");
  assert.equal(safetyLabel("kids", prayer.human_safety).text, "Kid-safe");
  for (const id of ["florist-kalanchoe", "panda-plant"]) {
    const plant = byId.get(id);
    assert.ok(plant, id);
    assert.equal(safetyLabel("pets", plant.pet_safety).text, "Caution: toxic to pets");
    assert.equal(safetyLabel("kids", plant.human_safety).text, "Caution: toxic to kids");
  }
});

test("catalog records do not get a safe label unless the values are non_toxic", () => {
  const plants = JSON.parse(
    fs.readFileSync(path.join(import.meta.dirname, "../src/data/plants.json"), "utf8"),
  ) as {
    id: string;
    human_safety?: { humans?: string | null };
    pet_safety?: { cats?: string | null; dogs?: string | null };
  }[];
  for (const plant of plants) {
    const kid = safetyLabel("kids", plant.human_safety);
    const pet = safetyLabel("pets", plant.pet_safety);
    assertBadge(kid);
    assertBadge(pet);
    if (/\bsafe\b/i.test(kid.text)) {
      assert.equal(plant.human_safety?.humans, "non_toxic", plant.id);
      assert.equal(kid.text, "Kid-safe");
    }
    if (/\bsafe\b/i.test(pet.text)) {
      assert.equal(plant.pet_safety?.cats, "non_toxic", plant.id);
      assert.equal(plant.pet_safety?.dogs, "non_toxic", plant.id);
      assert.equal(pet.text, "Pet-safe");
    }
  }
});
