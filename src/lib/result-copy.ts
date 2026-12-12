import plants from "../data/plants.json" with { type: "json" };
import raw from "../data/result-copy.json" with { type: "json" };
import types from "../data/types.json" with { type: "json" };
import { assertContentLinks } from "./content-links.ts";
import { GUIDE_SLUGS } from "./guides.ts";
import { applyLiveLabels } from "./live-labels.ts";
import { inlineText, parseBlocks, type Block } from "./markdown.ts";
import { isLiveType, slugForType } from "./site.ts";

export type ResultCopy = {
  slug: string;
  route: string;
  title: string;
  meta_description: string;
  quiz_spec: string;
  catalog_id: string;
  data_commit: string;
  body: string;
};

const copy = raw as Record<string, ResultCopy>;

function liveSlugs(): string[] {
  return types.filter((type) => isLiveType(type)).map((type) => slugForType(type.id));
}

function readResults(): ResultCopy[] {
  const slugs = liveSlugs();
  const keys = Object.keys(copy);
  if (keys.length !== slugs.length || slugs.some((slug) => !keys.includes(slug))) {
    throw new Error(`Result copy keys ${keys.join(", ")} do not match live types ${slugs.join(", ")}`);
  }
  return slugs.map((slug) => {
    const row = copy[slug];
    if (row.slug !== slug) throw new Error(`Result copy slug ${row.slug} != ${slug}`);
    if (row.route !== `/result/${slug}/`) throw new Error(`Result copy route ${row.route}`);
    if (!row.title || !row.meta_description || !row.body.startsWith("# ")) {
      throw new Error(`Result copy ${slug} is incomplete`);
    }
    if (row.title.length >= 60) throw new Error(`${slug} title is ${row.title.length} characters`);
    if (row.meta_description.length >= 155) {
      throw new Error(`${slug} meta description is ${row.meta_description.length} characters`);
    }
    assertContentLinks(row.body, `result ${slug}`, {
      guides: GUIDE_SLUGS,
      plants: plants.map((plant) => plant.id),
      results: slugs,
    });
    return row;
  });
}

let cache: ResultCopy[] | undefined;

export function loadResultCopy(): ResultCopy[] {
  if (!cache) cache = readResults();
  return cache;
}

export function resultCopyFor(slug: string): ResultCopy | undefined {
  return loadResultCopy().find((row) => row.slug === slug);
}

/** Blocks for the article under the hero. The hero already shows the same h1. */
export function blocksForResult(slug: string, heroTitle: string): Block[] {
  const row = resultCopyFor(slug);
  if (!row) throw new Error(`Missing result copy ${slug}`);
  const blocks = parseBlocks(applyLiveLabels(row.body).markdown);
  const first = blocks[0];
  if (first?.t === "h" && first.level === 1 && inlineText(first.c) === heroTitle) {
    return blocks.slice(1);
  }
  return blocks;
}
