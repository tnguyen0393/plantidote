import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { loadAnswerImages, slugForAnswer } from "../src/lib/answer-art.ts";

const root = path.resolve(import.meta.dirname, "..");
const questions = JSON.parse(fs.readFileSync(path.join(root, "src/data/questions.json"), "utf8")) as {
  id: string;
  answers: { id: string; visual: { alt: string } }[];
}[];
const alts = JSON.parse(fs.readFileSync(path.join(root, "src/data/answers_alt.json"), "utf8")) as Record<string, string>;

test("answer tiles are looked up by answer id and missing tiles are omitted", () => {
  const ids = questions.flatMap((question) => question.answers.map((answer) => answer.id));
  const images = loadAnswerImages(ids);
  const files = fs.readdirSync(path.join(root, "public/art/answers"));
  const source = fs.readFileSync(path.join(root, "src/lib/answer-art.ts"), "utf8");
  assert.equal(ids.length, 42);
  assert.doesNotMatch(source, /answer_q0[34]/);
  for (const id of ids) {
    const slug = slugForAnswer(id);
    const matches = files.filter((file) => file.endsWith(`_${slug}.png`));
    const src = images[id];
    if (matches.length === 0) {
      assert.equal(src, undefined, id);
      continue;
    }
    assert.ok(src, id);
    assert.ok(src.endsWith(`${slug}.png`), src);
    assert.ok(fs.existsSync(path.join(root, "public", src)));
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

test("found tiles keep the alt text stored for that file", () => {
  const ids = questions.flatMap((question) => question.answers.map((answer) => answer.id));
  const images = loadAnswerImages(ids);
  for (const question of questions) {
    for (const answer of question.answers) {
      const src = images[answer.id];
      if (!src) continue;
      const file = src.slice(src.lastIndexOf("/") + 1);
      if (file in alts) assert.equal(answer.visual.alt, alts[file], file);
    }
  }
});

test("care badge colors use ink or off-white text, never lime or lavender text", () => {
  const css = fs.readFileSync(path.join(root, "src/app/globals.css"), "utf8");
  for (const name of ["care-easy", "care-moderate", "care-challenging"]) {
    const block = css.match(new RegExp(`\\.${name}\\s*\\{[^}]+\\}`));
    assert.ok(block, name);
    assert.doesNotMatch(block[0], /color:\s*var\(--lime\)/);
    assert.doesNotMatch(block[0], /color:\s*var\(--lav\)/);
  }
  assert.match(css, /\.care-easy\s*\{[^}]*background:\s*var\(--lime\)[^}]*color:\s*var\(--ink\)/);
  assert.match(css, /\.care-moderate\s*\{[^}]*background:\s*var\(--lav\)[^}]*color:\s*var\(--ink\)/);
  assert.match(css, /\.care-challenging\s*\{[^}]*background:\s*var\(--blue\)[^}]*color:\s*var\(--bg\)/);
  const soft = css.match(/\.btn\.btn-soft\s*\{[^}]+\}/);
  assert.ok(soft, "softened retake button");
  assert.match(soft[0], /color:\s*#000000/);
  assert.doesNotMatch(soft[0], /lime|lavender|--lav|--lime/i);
  const help = css.match(/\.retake-help\s*\{[^}]+\}/);
  assert.ok(help, "softened retake helper");
  assert.match(help[0], /color:\s*#000000/);
  assert.doesNotMatch(help[0], /lime|lavender|--lav|--lime/i);
});
