export type Inline =
  | { t: "text"; v: string }
  | { t: "strong"; c: Inline[] }
  | { t: "em"; c: Inline[] }
  | { t: "a"; href: string; c: Inline[] };

export type Block =
  | { t: "h"; level: 1 | 2 | 3; c: Inline[] }
  | { t: "p"; c: Inline[] }
  | { t: "ul"; items: Inline[][] }
  | { t: "table"; head: Inline[][]; rows: Inline[][][] };

export function inlineText(nodes: Inline[]): string {
  return nodes
    .map((node) => {
      if (node.t === "text") return node.v;
      return inlineText(node.c);
    })
    .join("");
}

export function extractLinks(markdown: string): string[] {
  return [...markdown.matchAll(/\]\((\/[^)\s]+)\)/g)].map((match) => match[1]);
}

export function blockLinks(blocks: Block[]): string[] {
  const hrefs: string[] = [];
  const walk = (nodes: Inline[]) => {
    for (const node of nodes) {
      if (node.t === "a") hrefs.push(node.href);
      if (node.t !== "text") walk(node.c);
    }
  };
  for (const block of blocks) {
    if (block.t === "h" || block.t === "p") walk(block.c);
    else if (block.t === "ul") for (const item of block.items) walk(item);
    else {
      for (const cell of block.head) walk(cell);
      for (const row of block.rows) for (const cell of row) walk(cell);
    }
  }
  return hrefs;
}

/** The small markdown subset used by the guides and result pages. */
export function parseBlocks(markdown: string): Block[] {
  const lines = markdown.split("\n");
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim() === "") {
      i += 1;
      continue;
    }
    if (line.startsWith("#")) {
      const heading = /^(#{1,3}) (.+)$/.exec(line);
      if (!heading) throw new Error(`Bad heading: ${line}`);
      blocks.push({
        t: "h",
        level: heading[1].length as 1 | 2 | 3,
        c: parseInline(heading[2]),
      });
      i += 1;
      continue;
    }
    if (line.startsWith("|")) {
      const raw: string[] = [];
      while (i < lines.length && lines[i].startsWith("|")) {
        raw.push(lines[i]);
        i += 1;
      }
      if (raw.length < 2 || !isSeparator(raw[1])) throw new Error(`Bad table: ${raw[0]}`);
      const head = splitRow(raw[0]).map(parseInline);
      const rows = raw.slice(2).map((row) => splitRow(row).map(parseInline));
      for (const row of rows) {
        if (row.length !== head.length) throw new Error(`Table width ${row.length} != ${head.length}`);
      }
      blocks.push({ t: "table", head, rows });
      continue;
    }
    if (line.startsWith("- ")) {
      const items: Inline[][] = [];
      while (i < lines.length && lines[i].startsWith("- ")) {
        items.push(parseInline(lines[i].slice(2)));
        i += 1;
      }
      blocks.push({ t: "ul", items });
      continue;
    }
    blocks.push({ t: "p", c: parseInline(line) });
    i += 1;
  }
  if (blocks.length === 0) throw new Error("Empty markdown");
  return blocks;
}

function splitRow(line: string): string[] {
  let text = line.trim();
  if (text.startsWith("|")) text = text.slice(1);
  if (text.endsWith("|")) text = text.slice(0, -1);
  return text.split("|").map((cell) => cell.trim());
}

function isSeparator(line: string): boolean {
  const cells = splitRow(line);
  return cells.length > 0 && cells.every((cell) => /^:?-{3,}:?$/.test(cell));
}

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let text = "";
  let i = 0;
  const flush = () => {
    if (text) {
      out.push({ t: "text", v: text });
      text = "";
    }
  };
  while (i < src.length) {
    if (src.startsWith("**", i)) {
      const end = src.indexOf("**", i + 2);
      if (end !== -1) {
        flush();
        out.push({ t: "strong", c: parseInline(src.slice(i + 2, end)) });
        i = end + 2;
        continue;
      }
    }
    if (src[i] === "*") {
      const end = src.indexOf("*", i + 1);
      if (end !== -1) {
        flush();
        out.push({ t: "em", c: parseInline(src.slice(i + 1, end)) });
        i = end + 1;
        continue;
      }
    }
    if (src[i] === "[") {
      const link = /^\[([^\]]*)\]\(([^)\s]+)\)/.exec(src.slice(i));
      if (link) {
        flush();
        out.push({ t: "a", href: link[2], c: parseInline(link[1]) });
        i += link[0].length;
        continue;
      }
    }
    text += src[i];
    i += 1;
  }
  flush();
  return out;
}
