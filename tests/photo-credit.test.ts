import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { creditAddsResized } from "../src/lib/photo-credit.ts";

const root = path.resolve(import.meta.dirname, "..");

function readJson(rel: string) {
  return JSON.parse(fs.readFileSync(path.join(root, rel), "utf8"));
}

type Derivative = { original: [number, number]; resized: boolean };
type Plant = {
  id: string;
  images: { attribution_text: string; modifications?: string[] }[];
};

const plants = readJson("src/data/plants.json") as Plant[];
const derivatives = readJson("src/data/image-derivatives.json") as Record<string, Derivative>;
const meta = readJson("src/data/image-meta.json") as Record<string, { width: number; height: number }>;

test("image derivatives cover the catalog and match served sizes", () => {
  assert.deepEqual(Object.keys(derivatives).sort(), plants.map((plant) => plant.id).sort());
  for (const plant of plants) {
    const row = derivatives[plant.id];
    const [width, height] = row.original;
    const served = meta[plant.id];
    assert.ok(served, plant.id);
    assert.equal(row.resized, Math.max(width, height) > 1600, plant.id);
    if (row.resized) {
      assert.ok(Math.max(served.width, served.height) <= 1600, plant.id);
      assert.notDeepEqual([served.width, served.height], [width, height], plant.id);
    } else {
      assert.deepEqual([served.width, served.height], [width, height], plant.id);
      assert.equal(
        creditAddsResized(false, plant.images[0].attribution_text, plant.images[0].modifications),
        false,
      );
    }
  }
});

test("resized is added once, and skipped when the record already says so", () => {
  assert.equal(creditAddsResized(true, "Photo by A / Wikimedia Commons / CC BY 4.0", undefined), true);
  assert.equal(creditAddsResized(false, "Photo by A / Wikimedia Commons / CC BY-SA 4.0", undefined), false);
  assert.equal(
    creditAddsResized(true, "Photo by A / Wikimedia Commons / CC BY 3.0, resized", ["resized"]),
    false,
  );
  assert.equal(creditAddsResized(true, "Photo by A / Wikimedia Commons / CC BY 4.0, resized", undefined), false);
  assert.equal(creditAddsResized(true, "Photo by A / Wikimedia Commons / CC BY 4.0", ["cropped"]), true);
  const noted = plants.filter((plant) => plant.images[0].modifications?.includes("resized"));
  assert.deepEqual(noted.map((plant) => plant.id), [
    "gloxinia",
    "hoya-carnosa",
    "cissus-rhombifolia",
    "exacum-affine",
    "graptopetalum-paraguayense",
    "ceropegia-woodii",
    "gerbera-jamesonii",
    "kohleria-lindeniana",
    "episcia-reptans",
  ]);
  for (const plant of plants) {
    const image = plant.images[0];
    const adds = creditAddsResized(derivatives[plant.id].resized, image.attribution_text, image.modifications);
    if (image.modifications?.includes("resized") || /\bresized\b/i.test(image.attribution_text)) {
      assert.equal(adds, false, plant.id);
    } else {
      assert.equal(adds, derivatives[plant.id].resized, plant.id);
    }
  }
});
