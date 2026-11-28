# Design tokens

Palette replaces the parchment / clay / moss set in `art/style_direction.md`. Ratios use the WCAG 2.x relative-luminance formula. Body text needs 4.5:1. Large text and non-text UI need 3:1.

Lime `#E1ED63` and lavender `#D4B6FF` are backgrounds and accents only. They are never text colors.

| Token | Hex | Role |
| --- | --- | --- |
| Off-white | `#F3F6ED` | Page background, text on blue |
| Black | `#000000` | Body, headings, borders |
| Lime | `#E1ED63` | Callouts, secondary buttons, share-card chips |
| Lavender | `#D4B6FF` | Type panel, selected answer, share-card character panel |
| Blue | `#1A38CE` | Links, primary buttons, focus ring, progress, wordmark |

## Text / background pairs in the UI

| Text | Background | Ratio | Where |
| --- | --- | ---: | --- |
| `#000000` | `#F3F6ED` | 19.22:1 | Body, headings, ghost buttons, captions |
| `#000000` | `#E1ED63` | 16.50:1 | Long-absence callout, Tough room note, lime button, share chips |
| `#000000` | `#D4B6FF` | 11.93:1 | Personality panel, selected picture choice |
| `#1A38CE` | `#F3F6ED` | 7.68:1 | Links, wordmark |
| `#F3F6ED` | `#1A38CE` | 7.68:1 | Primary button label, skip link, share-card kicker |

## Non-text UI

| Foreground | Adjacent | Ratio | Where |
| --- | --- | ---: | --- |
| `#1A38CE` | `#F3F6ED` | 7.68:1 | Focus ring, progress fill, primary button edge |
| `#1A38CE` | `#D4B6FF` | 4.77:1 | Selected-answer border on lavender |
| `#000000` | `#F3F6ED` | 19.22:1 | Card borders, lime-button border, dashed placeholders |

Blue text is not placed on lime or lavender.

## Type

- Headings: Fraunces (self-hosted, `public/fonts/Fraunces.ttf`, SIL OFL 1.1).
- Body, UI, buttons: Nunito Sans (self-hosted, `public/fonts/NunitoSans.ttf`, SIL OFL 1.1).
- Body size is 17px. License texts sit next to the font files.

## Art on the new palette

Character and answer-tile art was drawn for the old warm palette (soil ink, olive, ochre, dusty rose, slate teal, sage, cornflower, and a mist-leaf tile fill around `#E7EFE4`). It was not redrawn.

Off-white `#F3F6ED` is close to the original parchment, so the tiles sit reasonably on the page. The lavender character panel clashes with the ochre Sun Worshipper and the dusty-rose Helicopter Plant Parent, and less so with olive and sage. Lime chips do not appear behind the illustrations.
