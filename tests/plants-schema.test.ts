import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

const root = path.resolve(import.meta.dirname, "..");

function readJson(rel: string) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

test("catalog tags stay inside plant-schema v2.2", () => {
  const schema = readJson("src/data/plant-schema.v2.2.json") as {
    $defs: { personality_tag: { enum: string[] }; care_level: { enum: string[] } };
  };
  const v21 = readJson("src/data/plant-schema.v2.1.json") as {
    $defs: { personality_tag: { enum: string[] } };
  };
  const previous = readJson("src/data/plant-schema.v2.json") as {
    $defs: { personality_tag: { enum: string[] } };
  };
  const plants = readJson("src/data/plants.json") as {
    id: string;
    care_level: string;
    personality_tags: string[];
  }[];
  const tags = schema.$defs.personality_tag.enum;
  assert.ok(tags.includes("collector"));
  assert.ok(v21.$defs.personality_tag.enum.includes("collector"));
  assert.equal(previous.$defs.personality_tag.enum.includes("collector"), false);
  assert.equal(plants.length, 47);
  assert.equal(new Set(plants.map((plant) => plant.id)).size, 47);
  for (const plant of plants) {
    assert.ok(schema.$defs.care_level.enum.includes(plant.care_level), plant.id);
    for (const tag of plant.personality_tags) {
      assert.ok(tags.includes(tag), `${plant.id} ${tag}`);
    }
  }
});
