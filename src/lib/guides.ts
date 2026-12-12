import fs from "node:fs";
import path from "node:path";
import plants from "../data/plants.json" with { type: "json" };
import { assertContentLinks } from "./content-links.ts";
import { applyLiveLabels } from "./live-labels.ts";
import { parseBlocks, type Block } from "./markdown.ts";
import { TYPE_SLUGS } from "./site.ts";

/** Plan order. The index and the sitemap use this, not directory order. */
export const GUIDE_SLUGS = [
  "houseplants-safe-for-kids-and-pets",
  "low-light-indoor-plants",
  "houseplants-that-forgive-missed-waterings",
  "humidity-loving-houseplants",
  "compact-indoor-plants",
  "indoor-plants-for-a-sunny-window",
  "indoor-ferns",
  "pet-safe-low-light-indoor-plants",
] as const;

export const GUIDE_INDEX = {
  title: "Care guides",
  description: "Eight care guides from the Plantidote catalog. Each one follows the plant records.",
};

export type GuideDoc = {
  slug: string;
  title: string;
  description: string;
  url: string;
  catalog: string;
  body: string;
};

const DIR = path.join(process.cwd(), "src/content/guides");
const PLANT_IDS = plants.map((plant) => plant.id);
const RESULT_SLUGS = Object.values(TYPE_SLUGS);

function parseFrontMatter(raw: string, file: string): { data: Record<string, string>; body: string } {
  if (!raw.startsWith("---\n")) throw new Error(`${file}: missing front matter`);
  const end = raw.indexOf("\n---\n", 4);
  if (end < 0) throw new Error(`${file}: unclosed front matter`);
  const data: Record<string, string> = {};
  for (const line of raw.slice(4, end).split("\n")) {
    if (!line.trim()) continue;
    const match = /^([A-Za-z0-9_]+):\s(.*)$/.exec(line);
    if (!match) throw new Error(`${file}: bad front matter line ${line}`);
    data[match[1]] = match[2];
  }
  return { data, body: raw.slice(end + "\n---\n".length) };
}

function readGuides(): GuideDoc[] {
  const files = fs.readdirSync(DIR).filter((file) => file.endsWith(".md"));
  const bySlug = new Map<string, GuideDoc>();
  for (const file of files) {
    const slug = file.slice(0, -".md".length);
    const raw = fs.readFileSync(path.join(DIR, file), "utf8");
    const { data, body } = parseFrontMatter(raw, file);
    if (data.slug !== slug) throw new Error(`${file}: slug is ${data.slug}`);
    if (data.url !== `/guides/${slug}/`) throw new Error(`${file}: url is ${data.url}`);
    if (!data.title || !data.description || !data.catalog) throw new Error(`${file}: missing fields`);
    if (data.title.length >= 60) throw new Error(`${file}: title is ${data.title.length} characters`);
    if (data.description.length >= 155) throw new Error(`${file}: description is ${data.description.length} characters`);
    assertContentLinks(body, file, {
      guides: GUIDE_SLUGS,
      plants: PLANT_IDS,
      results: RESULT_SLUGS,
      selfGuide: slug,
    });
    bySlug.set(slug, {
      slug,
      title: data.title,
      description: data.description,
      url: data.url,
      catalog: data.catalog,
      body,
    });
  }
  if (bySlug.size !== GUIDE_SLUGS.length) {
    throw new Error(`Expected ${GUIDE_SLUGS.length} guides, found ${[...bySlug.keys()].join(", ")}`);
  }
  return GUIDE_SLUGS.map((slug) => {
    const doc = bySlug.get(slug);
    if (!doc) throw new Error(`Missing guide ${slug}`);
    return doc;
  });
}

let cache: GuideDoc[] | undefined;

export function loadGuides(): GuideDoc[] {
  if (!cache) cache = readGuides();
  return cache;
}

export function guideBySlug(slug: string): GuideDoc | undefined {
  return loadGuides().find((guide) => guide.slug === slug);
}

export function blocksForGuide(slug: string): Block[] {
  const guide = guideBySlug(slug);
  if (!guide) throw new Error(`Missing guide ${slug}`);
  return parseBlocks(applyLiveLabels(guide.body).markdown);
}
