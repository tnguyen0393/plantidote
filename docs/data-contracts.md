# Data contracts

Launch data is indoor only. Question text, scoring rules, and plant facts are copied from the inputs and are not rewritten here.

## Routes

| Route | What it is |
| --- | --- |
| `/` | Landing. WebSite JSON-LD. Start link. Plant name index. |
| `/quiz/` | One picture-choice question at a time. State stays in the browser. |
| `/result/[type]/` | One static page per personality type. Personal picks are client-rendered from the `a` query. |
| `/plants/[id]/` | Static detail page for each of the 30 plants. |

`[type]` is the art slug, not the spec id:

| Spec id | Slug |
| --- | --- |
| `low_key_legend` | `low-key-legend` |
| `jungle_romantic` | `jungle-romantic` |
| `sun_worshipper` | `sun-worshipper` |
| `cozy_homebody` | `cozy-homebody` |
| `tiny_curator` | `tiny-curator` |
| `doting_parent` | `helicopter-plant-parent` |

Quiz answers are passed as `?a=` plus ten answer ids in question order, comma-separated. Example: `/result/sun-worshipper/?a=a_light_direct,a_time_all,...`. The link reloads and can be shared. A result whose answers belong to a different type redirects to that type and keeps `a`.

## Plants

`src/data/plants.json` is the catalog (schema `src/data/plant-schema.v2.json`). Detail pages read it at build time.

`src/data/catalog.json` is the client subset used to score and render picks: id, names, light, care, water need, pet and human safety, indoor/outdoor, space, humidity, tags, height, and the hero image with author, license, license URL, source URL, attribution, width, and height. A test checks those fields against `plants.json`.

Photos live at `public/images/plants/<id>/hero.jpg`. The record's `images[].path` (`images/plants/<id>/hero.jpg`) is served from that public path. Pages use a plain `<img>` with width, height, and `loading="lazy"`. Attribution (author, license linked to `license_url`, source link) sits under the photo, not on it.

Plant JSON-LD is `schema.org/Thing`. It has no `Product`, `Offer`, price, or rating.

## Quiz and scoring

`src/data/questions.json` and `src/data/types.json` are the spec files. `src/lib/scorer.ts` is a port of `reference/python/scorer.py`.

`score(answerIds, plants, mode, answerMap, types)` returns the Python result: `result_type`, `type_weights`, `combined_hard_constraints`, `eligible_count`, `status` (`ok` | `tough_room_partial` | `tough_room_empty`), `top_plants` (at most 5), `scores`, `unlock_hints`, `long_absence_tip`, `long_absence_tip_message`, `mode`.

Hard filters fail closed. Unknown pet safety excludes the plant for everyone. Unknown `water_need` excludes it in production. Unknown human safety excludes it in production when kids or visiting kids were answered. `indoor_outdoor: "both"` still passes, because that is what `scorer.py` does.

`src/data/fixtures.json` is the fictional 10-plant catalog, not a list of cases. `tests/expected.json` holds the cases (the five worked examples plus fail-closed edges) with outputs from the Python reference. `scripts/generate-expected.py` regenerates that file.

The Tough room note is built in `src/lib/fallback-copy.ts` from the spec's plain-words and example sentences. Its unlock hints also run when 1–4 plants match, and they never include pets, kids, or `indoor_only`. The scorer's own `unlock_hints` stay the Python shape: empty-production only, and `indoor_only` can appear. The page shows the spec note, not that raw list.

## Affiliate slot

`Disclosure` and `AffiliateLink` are placeholders. The visible line is "Affiliate links coming soon — disclosure placeholder".

When a real href is passed, `AffiliateLink` renders:

```html
<a href="…" rel="sponsored nofollow" target="_blank">…</a>
```

with `Disclosure` beside it. Href values come from Affiliate & Compliance Ops. Do not cloak links or hardcode prices.

## Site URL

`SITE_URL` in `src/lib/site.ts` defaults to `https://plantidote.pages.dev`. Set `NEXT_PUBLIC_SITE_URL` at build time when a domain is confirmed. Share cards and canonical URLs use it. Personal share images are drawn in the browser (1200×630 and 1080×1080) with the visitor's top 3 names. Static files in `public/og/` are the per-type link-preview images (character, type name, blurb, site URL, no plant photos, no invented pick names).
