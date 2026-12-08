/**
 * Share-link resolver for quiz spec v4.1.
 * Every link is scored by the v4.1 scorer on the current catalog.
 * There is no frozen v4.0 snapshot.
 */

import { CATALOG_VERSION, R_MAX, scoreV41, type PenaltyTable, type ScoreResultV41 } from "./scorer-v41.ts";
import type { AnswerRecord, PlantRecordV4, TypeRecordV4 } from "./scorer-v4.ts";

export { CATALOG_VERSION };

const SUPPORTED = new Set(["4.1"]);
const R_WELL_FORMED = /^(0|[1-9][0-9]*)$/;

export type QuizQuestion = { answers: { id: string }[] };

export type ParsedUrl =
  | { kind: "empty" }
  | { kind: "invalid"; reason?: string }
  | { kind: "ok"; a: string[]; r: number; legacy_rescored: boolean; notices: string[] };

export type ResolvedUrl =
  | { kind: "empty" }
  | { kind: "invalid"; reason?: string }
  | {
      kind: "ok";
      a: string[];
      r: number;
      legacy_rescored: boolean;
      notices: string[];
      scorer: "v4.1";
      catalog_version: string;
      result: ScoreResultV41;
    };

function queryOf(url: string): string {
  const index = url.indexOf("?");
  return index >= 0 ? url.slice(index + 1) : "";
}

function first(params: URLSearchParams, key: string): string | null {
  return params.has(key) ? (params.get(key) ?? "") : null;
}

export function parseResultUrl(url: string, questions: readonly QuizQuestion[]): ParsedUrl {
  const params = new URLSearchParams(queryOf(url));
  const raw = first(params, "a");
  if (!raw) return { kind: "empty" };
  const ids = raw.split(",").filter(Boolean);
  const valid =
    ids.length === questions.length &&
    ids.every((id, index) => questions[index]?.answers.some((answer) => answer.id === id));
  if (!valid) return { kind: "invalid" };
  const version = first(params, "v");
  if (version === null) {
    const notices = first(params, "r") !== null ? ["no_v_r_ignored"] : [];
    return { kind: "ok", a: ids, r: 0, legacy_rescored: true, notices };
  }
  if (!SUPPORTED.has(version)) return { kind: "invalid", reason: "unknown_spec_version" };
  const notices: string[] = [];
  let legacy = false;
  const catalog = first(params, "c");
  if (catalog !== CATALOG_VERSION) {
    legacy = true;
    notices.push(catalog === null ? "c_missing_used_current" : "c_not_current_used_current");
  }
  let r = 0;
  const rawR = first(params, "r");
  if (rawR !== null) {
    if (R_WELL_FORMED.test(rawR)) {
      r = Number(rawR);
      if (r > R_MAX) {
        r = R_MAX;
        notices.push("r_clamped_to_99");
      }
    } else {
      notices.push("bad_r_used_0");
    }
  }
  return { kind: "ok", a: ids, r, legacy_rescored: legacy, notices };
}

/** Parameters in order a, v, c, r. r is omitted when it is 0. */
export function canonicalResultUrl(slug: string, answerIds: readonly string[], r = 0): string {
  const url = `/result/${slug}/?a=${answerIds.join(",")}&v=4.1&c=${CATALOG_VERSION}`;
  return r ? `${url}&r=${r}` : url;
}

export async function resolveResultUrl(
  url: string,
  input: {
    plants: PlantRecordV4[];
    questions: readonly QuizQuestion[];
    types: TypeRecordV4[];
    answerMap: Record<string, AnswerRecord>;
    penalty: PenaltyTable;
  },
): Promise<ResolvedUrl> {
  const parsed = parseResultUrl(url, input.questions);
  if (parsed.kind !== "ok") return parsed;
  const result = await scoreV41(
    parsed.a,
    input.plants,
    "production",
    input.answerMap,
    input.types,
    input.penalty,
    parsed.r,
  );
  return {
    ...parsed,
    scorer: "v4.1",
    catalog_version: CATALOG_VERSION,
    result,
  };
}
