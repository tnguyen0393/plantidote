import assert from "node:assert/strict";
import test from "node:test";
import { safetyVerdict } from "../src/lib/safety-label.ts";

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
