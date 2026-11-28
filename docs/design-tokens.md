# Design tokens

Brand colors: off-white `#F3F6ED`, black `#000000`, lime `#E1ED63`, lavender `#D4B6FF`, blue `#1A38CE`.

Lime and lavender are backgrounds and accents only. They are never text colors.

Ink Soft `#3D3E3B` is the art palette's secondary text (off-white 25% + black 75%). Type accents come from `src/data/art-types.json`. Apricot, sky teal, pink, poppy, and spring green are extension hues in that file. Periwinkle, the lime dark sibling, and the lavender dark sibling are mixes declared there. Nothing here uses a color outside that palette.

Ratios use the WCAG 2.x relative-luminance formula. Body text needs 4.5:1. Large text and non-text UI need 3:1.

## Site UI

| Text | Background | Ratio | Where |
| --- | --- | ---: | --- |
| `#000000` | `#F3F6ED` | 19.22:1 | Body, headings, captions, share-card names and pick names |
| `#3D3E3B` | `#F3F6ED` | 9.85:1 | Share-card blurb and "TOP PICKS" label |
| `#000000` | `#E1ED63` | 16.50:1 | Long-absence callout, Tough room note, lime button |
| `#000000` | `#D4B6FF` | 11.93:1 | Selected picture choice |
| `#1A38CE` | `#F3F6ED` | 7.68:1 | Links, wordmark, share-card URL |
| `#F3F6ED` | `#1A38CE` | 7.68:1 | Primary button, skip link, home OG kicker |
| `#1A38CE` | `#D4B6FF` | 4.77:1 | Selected-answer border (non-text) |

Blue text is not placed on lime, lavender, or a type tint.

## Result panels and share cards

The result panel and the share-card character panel use the type tint with black text. The share-card kicker uses off-white text on the accent's dark sibling. Off-white text on the accent fills was not used: those pairs are below 4.5:1 (lime fill is 1.16:1, apricot 1.69:1, pink 1.85:1, sky teal 2.02:1, lavender 1.61:1, periwinkle 3.05:1, poppy 2.81:1, spring green 1.81:1).

| Type | Prop (art only) | Text | Background | Ratio | Role |
| --- | --- | --- | --- | ---: | --- |
| Low-Key Legend | folded lavender hoodie | `#F3F6ED` | `#8A3D0F` apricot dark | 6.97:1 | Kicker |
| Low-Key Legend | | `#000000` | `#F8D8BD` apricot tint | 15.55:1 | Panel |
| Low-Key Legend | | `#000000` | `#FFAB76` apricot fill | 11.34:1 | Fill, if text were placed on it |
| Jungle Romantic | curling vine with a blue bloom | `#F3F6ED` | `#0B5558` sky teal dark | 7.83:1 | Kicker |
| Jungle Romantic | | `#000000` | `#AEE0DD` sky teal tint | 14.51:1 | Panel |
| Jungle Romantic | | `#000000` | `#46BFC4` sky teal fill | 9.51:1 | Fill |
| Sun Worshipper | wide-brim lavender hat | `#F3F6ED` | `#565A26` lime dark | 6.66:1 | Kicker |
| Sun Worshipper | | `#000000` | `#ECF2B6` lime tint | 17.94:1 | Panel |
| Sun Worshipper | | `#000000` | `#E1ED63` lime fill | 16.50:1 | Fill |
| Cozy Homebody | steaming mug | `#F3F6ED` | `#483E57` lavender dark | 9.14:1 | Kicker |
| Cozy Homebody | | `#000000` | `#E7DCF4` lavender tint | 15.94:1 | Panel |
| Cozy Homebody | | `#000000` | `#D4B6FF` lavender fill | 11.93:1 | Fill |
| Tiny Curator | lime sphere on a plinth | `#F3F6ED` | `#1A38CE` periwinkle dark | 7.68:1 | Kicker |
| Tiny Curator | | `#000000` | `#C1CAE6` periwinkle tint | 12.86:1 | Panel |
| Tiny Curator | | `#000000` | `#7588DB` periwinkle fill | 6.30:1 | Fill |
| Helicopter Plant Parent | mister bottle | `#F3F6ED` | `#8C1F56` pink dark | 7.86:1 | Kicker |
| Helicopter Plant Parent | | `#000000` | `#F4D2DD` pink tint | 15.11:1 | Panel |
| Helicopter Plant Parent | | `#000000` | `#F59BC6` pink fill | 10.39:1 | Fill |
| Bloom Chaser | tear-off calendar with a circled day | `#F3F6ED` | `#8A2316` poppy dark | 8.24:1 | Kicker |
| Bloom Chaser | | `#000000` | `#F2BDB2` poppy tint | 12.70:1 | Panel |
| Bloom Chaser | | `#000000` | `#F0685A` poppy fill | 6.83:1 | Fill |
| Plant Nerd | handheld moisture meter | `#F3F6ED` | `#1E5C27` spring green dark | 7.35:1 | Kicker |
| Plant Nerd | | `#000000` | `#C3E5B9` spring green tint | 15.23:1 | Panel |
| Plant Nerd | | `#000000` | `#7BCB6A` spring green fill | 10.59:1 | Fill |

Pick names on the share card sit in black on off-white chips (19.22:1). The accent fill is only the chip's dot.

Dark on off-white is the same ratio as off-white on dark, because the WCAG contrast formula is symmetric. Poppy `#8A2316` on `#F3F6ED` is 8.24:1. Spring green `#1E5C27` on `#F3F6ED` is 7.35:1. The dark sibling is the kicker background, with off-white text on it. It is not set as text on the page. Fill colors are never text.

Bloom Chaser (Poppy) and Plant Nerd (Spring green) use the final v4 artwork. They are staged on this site: the live quiz is still spec v3.1, the scorer does not return them, and they have no result route. Tints are the art-pack values (fill at 40% over off-white).

## Type

- Headings: Fraunces (`public/fonts/Fraunces.ttf`, SIL OFL 1.1).
- Body and UI: Nunito Sans (`public/fonts/NunitoSans.ttf`, SIL OFL 1.1).
- The OFL texts sit beside those files. Provenance for the art and the fonts is `public/art/LICENSES.md`.
- Body size is 17px.

Answer-tile alt text for the live quiz matches `src/data/answers_alt.json`, looked up by answer id. The result page still reads the quiz spec character alt from `src/data/types.json`. Artwork file alts are `art_alt` for characters and `card_alt` for cards. `art-types.json` has no `character_alt`.
