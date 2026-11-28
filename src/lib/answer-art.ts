import fs from "node:fs";
import path from "node:path";

const FILE_RE = /^answer_q(\d+)_(.+)\.png$/;

export function slugForAnswer(answerId: string): string {
  return answerId.replace(/^a_/, "").replaceAll("_", "-");
}

/**
 * One lookup from answer id to a tile URL.
 * The q-number in the filename is not part of the key: v3 and v4 numbering
 * both match on the answer slug. When both exist, the higher number wins.
 * A missing tile is omitted so the quiz can render the answer without an image.
 */
export function loadAnswerImages(answerIds: readonly string[]): Record<string, string> {
  const dir = path.join(process.cwd(), "public/art/answers");
  const bySlug = new Map<string, { q: number; file: string }>();
  if (fs.existsSync(dir)) {
    for (const file of fs.readdirSync(dir)) {
      const match = FILE_RE.exec(file);
      if (!match) continue;
      const q = Number(match[1]);
      const slug = match[2];
      const previous = bySlug.get(slug);
      if (!previous || q > previous.q) bySlug.set(slug, { q, file });
    }
  }
  const images: Record<string, string> = {};
  for (const id of answerIds) {
    const hit = bySlug.get(slugForAnswer(id));
    if (hit) images[id] = `/art/answers/${hit.file}`;
  }
  return images;
}
