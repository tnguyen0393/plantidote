#!/usr/bin/env python3
"""Static per-type Open Graph images. Visitor picks are drawn in the browser."""
from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "og"
FONTS = ROOT / "public" / "fonts"
CHARS = ROOT / "public" / "art" / "characters"
OFF, INK, SOFT, BLUE = "#F3F6ED", "#000000", "#3D3E3B", "#1A38CE"
LAV = "#D4B6FF"
SITE = "https://plantidote.pages.dev"

SLUGS = {
    "low_key_legend": "low-key-legend",
    "jungle_romantic": "jungle-romantic",
    "sun_worshipper": "sun-worshipper",
    "cozy_homebody": "cozy-homebody",
    "tiny_curator": "tiny-curator",
    "doting_parent": "helicopter-plant-parent",
}


def font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(FONTS / name, size)


def wrap(draw: ImageDraw.ImageDraw, text: str, face: ImageFont.FreeTypeFont, width: int) -> list[str]:
    lines, cur = [], ""
    for word in text.split():
        trial = word if not cur else f"{cur} {word}"
        if draw.textlength(trial, font=face) <= width:
            cur = trial
        else:
            if cur:
                lines.append(cur)
            cur = word
    if cur:
        lines.append(cur)
    return lines


def crop_alpha(im: Image.Image) -> Image.Image:
    alpha = im.getchannel("A")
    mask = alpha.point(lambda v: 255 if v > 12 else 0)
    box = mask.getbbox()
    return im.crop(box) if box else im


def card(
    name: str,
    blurb: str,
    character: Image.Image | None,
    dest: Path,
    kicker: str = "YOUR PLANT TYPE",
    panel_fill: str = LAV,
    kicker_fill: str = BLUE,
) -> None:
    w, h, m = 1200, 630, 64
    img = Image.new("RGB", (w, h), OFF)
    draw = ImageDraw.Draw(img)
    panel = (m, m, m + 440, h - m)
    draw.rounded_rectangle(panel, radius=40, fill=panel_fill)
    if character is not None:
        pad = 30
        pw, ph = panel[2] - panel[0], panel[3] - panel[1]
        scale = min((pw - 2 * pad) / character.width, (ph - 2 * pad) / character.height)
        cw, ch = int(character.width * scale), int(character.height * scale)
        fitted = character.resize((cw, ch), Image.Resampling.LANCZOS)
        img.paste(fitted, (panel[0] + (pw - cw) // 2, panel[1] + (ph - ch) // 2), fitted)
    name_f = font("Fraunces.ttf", 48)
    body_f = font("NunitoSans.ttf", 26)
    url_f = font("NunitoSans.ttf", 22)
    kick_f = font("NunitoSans.ttf", 18)
    x = panel[2] + 48
    col_w = w - m - x
    y = m + 12
    kick = kicker
    kw = int(draw.textlength(kick, font=kick_f)) + 36
    draw.rounded_rectangle((x, y, x + kw, y + 36), radius=18, fill=kicker_fill)
    draw.text((x + kw / 2, y + 18), kick, font=kick_f, fill=OFF, anchor="mm")
    y += 56
    for line in wrap(draw, name, name_f, col_w):
        draw.text((x, y), line, font=name_f, fill=INK)
        y += 56
    y += 8
    for line in wrap(draw, blurb, body_f, col_w):
        draw.text((x, y), line, font=body_f, fill=SOFT)
        y += 34
    draw.text((x, h - m - 28), SITE, font=url_f, fill=BLUE)
    dest.parent.mkdir(parents=True, exist_ok=True)
    img.save(dest, optimize=True)
    print(dest.name, img.size)


def main() -> None:
    types = json.loads((ROOT / "src/data/types.json").read_text())
    art = json.loads((ROOT / "src/data/art-types.json").read_text())
    for item in types:
        slug = SLUGS[item["id"]]
        accent = art[slug]["accent"]
        character = crop_alpha(Image.open(CHARS / f"char_{slug}.png").convert("RGBA"))
        card(
            item["name"],
            item["blurb"],
            character,
            OUT / f"{slug}.png",
            panel_fill=accent["tint"],
            kicker_fill=accent["dark"],
        )
    card(
        "Plantidote",
        "A fun 'which plant are you' personality result plus practical, easy-care indoor plant picks.",
        None,
        OUT / "home.png",
        kicker="INDOOR PLANTS",
    )


if __name__ == "__main__":
    main()
