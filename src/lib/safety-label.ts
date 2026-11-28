export type SafetyVerdict = "safe" | "toxic" | "unknown";

/** Optional. The data team sets this; missing means the toxic caution stays. */
export type SafetyBasis = "sourced" | "fail_closed_default";

export type SafetyLabelTone = "default" | "caution" | "neutral";

export type SafetyLabel = {
  text: string;
  tone: SafetyLabelTone;
  verdict: SafetyVerdict;
  /** Existing badge classes: black on the page background, or black on lime for a sourced caution. */
  className: string;
};

/**
 * Fail closed. Safe only when every value is the affirmative `non_toxic` token.
 * Any `toxic` value wins. Null, missing, empty, or any other token is unknown.
 */
export function safetyVerdict(
  value: string | null | undefined | readonly (string | null | undefined)[],
): SafetyVerdict {
  const values = Array.isArray(value) ? value : [value];
  if (values.some((item) => item === "toxic")) return "toxic";
  if (values.length > 0 && values.every((item) => item === "non_toxic")) return "safe";
  return "unknown";
}

function readField(record: object | null | undefined, key: string): string | null | undefined {
  if (record == null || !(key in record)) return undefined;
  const value = (record as Record<string, unknown>)[key];
  if (typeof value === "string") return value;
  if (value === null) return null;
  return undefined;
}

/** Schema v2.2: a missing basis is treated as sourced. */
function effectiveBasis(record: object | null | undefined, key: string): SafetyBasis {
  return readField(record, key) === "fail_closed_default" ? "fail_closed_default" : "sourced";
}

function present(text: string, tone: SafetyLabelTone, verdict: SafetyVerdict): SafetyLabel {
  const className =
    tone === "caution" ? "chip chip-caution" : tone === "neutral" ? "chip chip-unknown" : "chip";
  return { text, tone, verdict, className };
}

/**
 * Kid and pet badge copy. Kid-safe and Pet-safe require `non_toxic`
 * (for pets, both cats and dogs). A toxic value with `fail_closed_default`
 * says safety is not confirmed. A missing basis counts as `sourced` and
 * keeps the toxic caution. Pet "not confirmed" requires every toxic animal
 * to be `fail_closed_default`. The returned verdict ignores basis.
 */
export function safetyLabel(
  audience: "kids" | "pets",
  safety: object | null | undefined,
): SafetyLabel {
  if (audience === "kids") {
    const verdict = safetyVerdict(readField(safety, "humans"));
    if (verdict === "safe") return present("Kid-safe", "default", verdict);
    if (verdict === "toxic") {
      if (effectiveBasis(safety, "basis") === "fail_closed_default") {
        return present("Kid safety not confirmed", "neutral", verdict);
      }
      return present("Caution: toxic to kids", "caution", verdict);
    }
    return present("Kids: Safety unknown", "neutral", verdict);
  }

  const cats = readField(safety, "cats");
  const dogs = readField(safety, "dogs");
  const verdict = safetyVerdict([cats, dogs]);
  if (verdict === "safe") return present("Pet-safe", "default", verdict);
  if (verdict === "toxic") {
    const bases: SafetyBasis[] = [];
    if (cats === "toxic") bases.push(effectiveBasis(safety, "cats_basis"));
    if (dogs === "toxic") bases.push(effectiveBasis(safety, "dogs_basis"));
    if (bases.length > 0 && bases.every((basis) => basis === "fail_closed_default")) {
      return present("Pet safety not confirmed", "neutral", verdict);
    }
    return present("Caution: toxic to pets", "caution", verdict);
  }
  return present("Pets: Safety unknown", "neutral", verdict);
}
