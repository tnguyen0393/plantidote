import assert from "node:assert/strict";
import test from "node:test";
import plants from "../src/data/plants.json" with { type: "json" };
import types from "../src/data/types.json" with { type: "json" };
import { blockLinks, extractLinks, inlineText, parseBlocks } from "../src/lib/markdown.ts";
import { GUIDE_SLUGS, blocksForGuide, loadGuides } from "../src/lib/guides.ts";
import { applyLiveLabels, labelForPlant } from "../src/lib/live-labels.ts";
import { blocksForResult, loadResultCopy } from "../src/lib/result-copy.ts";
import { safetyLabel } from "../src/lib/safety-label.ts";
import { isLiveType, slugForType } from "../src/lib/site.ts";

const byId = new Map(plants.map((plant) => [plant.id, plant]));
const liveSlugs = types.filter((type) => isLiveType(type)).map((type) => slugForType(type.id));

function assertSlot(id: string, pet: string | null, kid: string | null) {
  const plant = byId.get(id);
  assert.ok(plant, id);
  if (pet !== null) {
    assert.equal(pet, safetyLabel("pets", plant.pet_safety).text, id);
    if (pet === "Pet-safe") {
      assert.equal(plant.pet_safety.cats, "non_toxic", id);
      assert.equal(plant.pet_safety.dogs, "non_toxic", id);
    } else {
      assert.notEqual(pet, "Pet-safe", id);
    }
  }
  if (kid !== null) {
    assert.equal(kid, safetyLabel("kids", plant.human_safety).text, id);
    if (kid === "Kid-safe") {
      assert.equal(plant.human_safety.humans, "non_toxic", id);
    } else {
      assert.notEqual(kid, "Kid-safe", id);
    }
  }
}

test("every guide and result route is generated from the live set", () => {
  const guides = loadGuides();
  assert.deepEqual(
    guides.map((guide) => guide.slug),
    [...GUIDE_SLUGS],
  );
  assert.equal(guides.length, 8);
  for (const guide of guides) {
    assert.equal(guide.url, `/guides/${guide.slug}/`);
    const blocks = blocksForGuide(guide.slug);
    assert.equal(blocks[0]?.t, "h");
    if (blocks[0]?.t === "h") {
      assert.equal(blocks[0].level, 1);
      assert.equal(inlineText(blocks[0].c), guide.title);
    }
    assert.deepEqual(blockLinks(blocks), extractLinks(guide.body));
  }

  const results = loadResultCopy();
  assert.deepEqual(
    results.map((row) => row.slug),
    liveSlugs,
  );
  assert.equal(results.length, 6);
  assert.equal(liveSlugs.includes("bloom-chaser"), false);
  assert.equal(liveSlugs.includes("plant-nerd"), false);
  for (const row of results) {
    const type = types.find((item) => slugForType(item.id) === row.slug);
    assert.ok(type);
    const blocks = blocksForResult(row.slug, type.name);
    assert.equal(blocks.some((block) => block.t === "h" && block.level === 1), false);
    assert.ok(blocks.length > 3, row.slug);
    const labeled = applyLiveLabels(row.body).markdown;
    assert.deepEqual(blockLinks(parseBlocks(labeled)), extractLinks(row.body));
  }
});

test("every internal guide, plant, and result link resolves", () => {
  const guideSlugs = new Set<string>(GUIDE_SLUGS);
  const plantIds = new Set(plants.map((plant) => plant.id));
  const resultSlugs = new Set(liveSlugs);
  const pages = [
    ...loadGuides().map((guide) => ({ from: guide.slug, body: guide.body })),
    ...loadResultCopy().map((row) => ({ from: row.slug, body: row.body })),
  ];
  assert.equal(pages.length, 14);
  for (const page of pages) {
    const hrefs = extractLinks(page.body);
    assert.ok(hrefs.length > 0, page.from);
    for (const href of hrefs) {
      if (href === "/quiz/" || href === "/plants/") continue;
      const parts = href.split("/");
      assert.equal(parts.length, 4, `${page.from} ${href}`);
      assert.equal(parts[3], "");
      const id = parts[2];
      if (parts[1] === "plants") assert.ok(plantIds.has(id), href);
      else if (parts[1] === "guides") {
        assert.ok(guideSlugs.has(id), href);
        assert.notEqual(id, page.from, href);
      } else if (parts[1] === "result") assert.ok(resultSlugs.has(id), href);
      else assert.fail(`${page.from} ${href}`);
    }
  }
});

test("labels on plant lines come from the record and never say safe unless non_toxic", () => {
  const docs = [
    ...loadGuides().map((guide) => guide.body),
    ...loadResultCopy().map((row) => row.body),
  ];
  let slots = 0;
  for (const body of docs) {
    const applied = applyLiveLabels(body);
    assert.ok(applied.slots.length > 0);
    slots += applied.slots.length;
    for (const slot of applied.slots) assertSlot(slot.id, slot.pet, slot.kid);
  }
  assert.ok(slots > 100);

  const snake = applyLiveLabels(
    "- **[Snake plant](/plants/snake-plant/)**: Easy care; Pet-safe; Kid-safe. Left as written except the labels.",
  );
  assert.equal(snake.slots[0]?.pet, "Caution: toxic to pets");
  assert.equal(snake.slots[0]?.kid, "Caution: toxic to kids");
  assert.equal(snake.markdown.includes("Pet-safe"), false);
  assert.equal(snake.markdown.includes("Kid-safe"), false);

  const iron = applyLiveLabels(
    "- **[Cast iron plant](/plants/cast-iron-plant/)**: Easy care; Caution: toxic to pets; Caution: toxic to kids. Note.",
  );
  assert.equal(iron.slots[0]?.pet, "Pet-safe");
  assert.equal(iron.slots[0]?.kid, "Kid-safe");
  assert.match(iron.markdown, /; Pet-safe; Kid-safe\./);

  const prayer = labelForPlant("prayer-plant");
  assert.equal(prayer.pet, "Pet safety not confirmed");
  assert.notEqual(prayer.pet, "Pet-safe");
  assert.equal(byId.get("prayer-plant")?.pet_safety.cats, "toxic");
});
