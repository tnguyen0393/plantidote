"use client";

import { useState } from "react";
import { accentForSlug, BLUE, INK, INK_SOFT, OFF } from "@/lib/palette";
import { SITE_URL, characterSrc } from "@/lib/site";

type Props = {
  slug: string;
  name: string;
  blurb: string;
  picks: string[];
};

export default function ShareCards({ slug, name, blurb, picks }: Props) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const names = picks.slice(0, 3);

  async function download(format: "og" | "square") {
    setBusy(format);
    setError(null);
    try {
      const blob = await renderCard(format, { slug, name, blurb, picks: names });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `plantidote-${slug}-${format === "og" ? "1200x630" : "1080x1080"}.png`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not make the image.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="share" aria-labelledby="share-heading">
      <h2 id="share-heading">Share image</h2>
      <div className="quiz-actions">
        <button type="button" className="btn" onClick={() => download("og")} disabled={busy !== null}>
          {busy === "og" ? "Making image…" : "Download link preview (1200×630)"}
        </button>
        <button type="button" className="btn btn-lime" onClick={() => download("square")} disabled={busy !== null}>
          {busy === "square" ? "Making image…" : "Download square (1080×1080)"}
        </button>
      </div>
      {error ? <p role="alert">{error}</p> : null}
    </section>
  );
}

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  await img.decode();
  return img;
}

function cropAlpha(img: HTMLImageElement): HTMLCanvasElement {
  const src = document.createElement("canvas");
  src.width = img.naturalWidth;
  src.height = img.naturalHeight;
  const ctx = src.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available.");
  ctx.drawImage(img, 0, 0);
  const { data, width, height } = ctx.getImageData(0, 0, src.width, src.height);
  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (data[(y * width + x) * 4 + 3] > 12) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return src;
  const out = document.createElement("canvas");
  out.width = maxX - minX + 1;
  out.height = maxY - minY + 1;
  out.getContext("2d")?.drawImage(src, minX, minY, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill: string,
  stroke?: string,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width <= maxWidth) line = trial;
    else {
      if (line) lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function ellipsize(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let cut = text;
  while (cut && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}…`;
}

async function renderCard(
  format: "og" | "square",
  content: { slug: string; name: string; blurb: string; picks: string[] },
): Promise<Blob> {
  await document.fonts.load("600 64px Fraunces");
  await document.fonts.load("700 28px 'Nunito Sans'");
  await document.fonts.ready;
  const accent = accentForSlug(content.slug);
  const character = cropAlpha(await loadImage(characterSrc(content.slug)));
  const width = format === "og" ? 1200 : 1080;
  const height = format === "og" ? 630 : 1080;
  const margin = format === "og" ? 64 : 80;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas is not available.");

  ctx.fillStyle = OFF;
  ctx.fillRect(0, 0, width, height);

  const panel =
    format === "og"
      ? { x: margin, y: margin, w: 440, h: height - margin * 2 }
      : { x: margin, y: margin, w: width - margin * 2, h: 460 };
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 40, accent.tint);

  const pad = 30;
  const scale = Math.min(
    (panel.w - pad * 2) / character.width,
    (panel.h - pad * 2) / character.height,
  );
  const cw = character.width * scale;
  const ch = character.height * scale;
  ctx.drawImage(
    character,
    panel.x + (panel.w - cw) / 2,
    panel.y + (panel.h - ch) / 2,
    cw,
    ch,
  );

  const colX = format === "og" ? panel.x + panel.w + 48 : margin;
  const colW = format === "og" ? width - margin - colX : width - margin * 2;
  const url = SITE_URL;
  ctx.textBaseline = "top";
  ctx.font = "800 17px 'Nunito Sans'";
  const kicker = "YOUR PLANT TYPE";
  const kickerW = ctx.measureText(kicker).width + 36;
  const kickerH = 36;
  const kickerX = format === "og" ? colX : colX + (colW - kickerW) / 2;
  let y = format === "og" ? margin + 8 : panel.y + panel.h + 28;
  roundRect(ctx, kickerX, y, kickerW, kickerH, kickerH / 2, accent.dark);
  ctx.fillStyle = OFF;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(kicker, kickerX + kickerW / 2, y + kickerH / 2 + 1);
  y += kickerH + (format === "og" ? 18 : 20);

  ctx.textAlign = format === "og" ? "left" : "center";
  ctx.textBaseline = "top";
  ctx.fillStyle = INK;
  ctx.font = "600 40px Fraunces";
  let nameSize = format === "og" ? 40 : 56;
  let nameLines: string[] = [];
  while (nameSize >= 32) {
    ctx.font = `600 ${nameSize}px Fraunces`;
    nameLines = wrap(ctx, content.name, colW);
    if (nameLines.length <= 2) break;
    nameSize -= 4;
  }
  const nameX = format === "og" ? colX : colX + colW / 2;
  for (const line of nameLines) {
    ctx.fillText(line, nameX, y);
    y += nameSize * 1.12;
  }
  y += 8;

  ctx.fillStyle = INK_SOFT;
  let blurbSize = format === "og" ? 22 : 28;
  ctx.font = `400 ${blurbSize}px 'Nunito Sans'`;
  let blurbLines = wrap(ctx, content.blurb, colW);
  while (blurbLines.length > 3 && blurbSize > 18) {
    blurbSize -= 2;
    ctx.font = `400 ${blurbSize}px 'Nunito Sans'`;
    blurbLines = wrap(ctx, content.blurb, colW);
  }
  for (const line of blurbLines) {
    ctx.fillText(line, nameX, y);
    y += blurbSize * 1.35;
  }
  y += 16;

  if (content.picks.length) {
    ctx.font = "700 16px 'Nunito Sans'";
    ctx.fillStyle = INK_SOFT;
    ctx.textAlign = format === "og" ? "left" : "center";
    ctx.fillText("TOP PICKS", nameX, y);
    y += 28;
    ctx.font = "700 20px 'Nunito Sans'";
    const chipH = 40;
    for (const pick of content.picks) {
      const label = ellipsize(ctx, pick, colW - 52);
      const chipW = Math.min(colW, ctx.measureText(label).width + 52);
      const chipX = format === "og" ? colX : colX + (colW - chipW) / 2;
      roundRect(ctx, chipX, y, chipW, chipH, chipH / 2, OFF, INK);
      ctx.beginPath();
      ctx.arc(chipX + 18, y + chipH / 2, 6, 0, Math.PI * 2);
      ctx.fillStyle = accent.fill;
      ctx.fill();
      ctx.fillStyle = INK;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, chipX + 32, y + chipH / 2 + 1);
      ctx.textAlign = format === "og" ? "left" : "center";
      ctx.textBaseline = "top";
      y += chipH + 10;
    }
  }

  ctx.font = "700 22px 'Nunito Sans'";
  let urlSize = 22;
  let shown = url;
  while (urlSize >= 14) {
    ctx.font = `700 ${urlSize}px 'Nunito Sans'`;
    if (ctx.measureText(url).width <= colW) {
      shown = url;
      break;
    }
    urlSize -= 1;
  }
  if (ctx.measureText(url).width > colW) shown = ellipsize(ctx, url, colW);
  ctx.fillStyle = BLUE;
  ctx.textBaseline = "alphabetic";
  const urlY = height - margin - 4;
  ctx.fillText(shown, nameX, urlY);

  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
  if (!blob) throw new Error("Could not export the image.");
  return blob;
}
