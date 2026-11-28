export type SafetyVerdict = "safe" | "toxic" | "unknown";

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
