import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { characterAlt } from "../src/lib/character-alt.ts";

const root = path.resolve(import.meta.dirname, "..");
const art = JSON.parse(fs.readFileSync(path.join(root, "src/data/art-types.json"), "utf8")) as Record<
  string,
  { id: string; art_alt?: string; character_alt?: string }
>;
const types = JSON.parse(fs.readFileSync(path.join(root, "src/data/types.json"), "utf8")) as {
  id: string;
  live?: boolean;
  character: { alt: string };
}[];

test("character alt comes from art_alt by type id, otherwise the spec alt", () => {
  const page = fs.readFileSync(path.join(root, "src/app/result/[type]/page.tsx"), "utf8");
  assert.match(page, /characterAlt\(/);
  assert.doesNotMatch(page, /character_alt/);
  assert.doesNotMatch(page, /Relaxed person|Delighted person|Person in a wide-brim/);
  const rows = Object.values(art);
  for (const type of types) {
    const row = rows.find((item) => item.id === type.id);
    const alt = characterAlt(type.id, rows, type.character.alt);
    if (row?.art_alt?.trim()) assert.equal(alt, row.art_alt);
    else assert.equal(alt, type.character.alt);
    if (row?.character_alt && row.character_alt !== alt) assert.notEqual(alt, row.character_alt);
    assert.doesNotMatch(alt, /^Relaxed person|^Delighted person|^Person /);
  }
  assert.equal(types.filter((type) => type.live === false).map((type) => type.id).sort().join(), "bloom_chaser,plant_nerd");
});
