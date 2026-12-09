import { extractLinks } from "./markdown.ts";

export function assertContentLinks(
  markdown: string,
  from: string,
  opts: {
    guides: readonly string[];
    plants: readonly string[];
    results: readonly string[];
    selfGuide?: string;
  },
): void {
  const guides = new Set(opts.guides);
  const plantIds = new Set(opts.plants);
  const results = new Set(opts.results);
  for (const href of extractLinks(markdown)) {
    if (href === "/quiz/" || href === "/plants/") continue;
    const parts = href.split("/");
    const id = parts.length === 4 && parts[0] === "" && parts[3] === "" ? parts[2] : "";
    if (id && parts[1] === "plants" && plantIds.has(id)) continue;
    if (id && parts[1] === "guides" && guides.has(id)) {
      if (opts.selfGuide === id) throw new Error(`${from} links to itself`);
      continue;
    }
    if (id && parts[1] === "result" && results.has(id)) continue;
    throw new Error(`${from} has unresolved link ${href}`);
  }
}
