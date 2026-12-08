import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import Ajv from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const root = path.resolve(import.meta.dirname, "..");

test("plants.json validates against plant-schema v2.2 with 0 errors", () => {
  assert.ok(fs.existsSync(path.join(root, "src/data/plant-schema.v2.json")));
  const schema = JSON.parse(
    fs.readFileSync(path.join(root, "src/data/plant-schema.v2.2.json"), "utf8"),
  ) as object;
  const plants = JSON.parse(fs.readFileSync(path.join(root, "src/data/plants.json"), "utf8")) as unknown[];
  assert.equal(plants.length, 53);
  const ajv = new Ajv({ allErrors: true, strict: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  const ok = validate(plants);
  assert.equal(ok, true, JSON.stringify(validate.errors, null, 2));
  assert.equal(validate.errors, null);
});
