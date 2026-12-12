# Data contracts

Launch data is indoor only. Question text, scoring rules, and plant facts are copied from the inputs and are not rewritten here.

## Routes

| Route | What it is |
| --- | --- |
| `/` | Landing. WebSite JSON-LD. Start link. Link to the plant catalog. |
| `/quiz/` | One picture-choice question at a time. State stays in the browser. |
| `/result/[type]/` | One static page per live personality type. The hero, the type name, and the blurb stay. The longer page copy from `src/data/result-copy.json` renders under the hero. Personal picks are client-rendered from the `a` query. Pet and kid labels in that copy are filled from `plants.json` at build time. |
| `/plants/` | Static catalog. One photo card per plant record (53). CollectionPage / ItemList JSON-LD. |
| `/plants/[id]/` | Static detail page for every plant record (53). |
| `/guides/` | Index of the eight care guides. |
| `/guides/[slug]/` | One static page per care guide. Copy is `src/content/guides/<slug>.md`. Pet and kid labels on the plant lines are filled from `plants.json` at build time. |

`[type]` is the art slug, not the spec id:

| Spec id | Slug |
| --- | --- |
| `low_key_legend` | `low-key-legend` |
| `jungle_romantic` | `jungle-romantic` |
| `sun_worshipper` | `sun-worshipper` |
| `cozy_homebody` | `cozy-homebody` |
| `tiny_curator` | `tiny-curator` |
| `doting_parent` | `helicopter-plant-parent` |

Care guide slugs, in index order: `houseplants-safe-for-kids-and-pets`, `low-light-indoor-plants`, `houseplants-that-forgive-missed-waterings`, `humidity-loving-houseplants`, `compact-indoor-plants`, `indoor-plants-for-a-sunny-window`, `indoor-ferns`, `pet-safe-low-light-indoor-plants`.

`src/data/art-types.json` includes the final v4 artwork for all eight types. Bloom Chaser (`bloom-chaser`, id `bloom_chaser`) and Plant Nerd (`plant-nerd`, id `plant_nerd`) stay inactive: the v4 scorer never returns those ids, and result pages are built only for live types, so these two have no route. Character image alt text is `art_alt`. Card image alt text is `card_alt`. `character_description` mirrors the spec pot description. There is no `character_alt` field.

Answer tiles use the final v4 question numbers. The quiz looks each tile up by answer id from `src/data/answers_alt.json`. No component hardcodes a question number. The four `q_experience` tiles are quiz answers. Staged cards are `public/art/cards/card_<slug>_og.png` and `card_<slug>_square.png`. Files in `public/og/` are the link previews from the art update.

Quiz answers are passed as `?a=` plus eleven answer ids in question order, comma-separated, then `v=4.1` and `c=b5h-53`. Leave `r` off the first result. Example: `/result/sun-worshipper/?a=a_light_direct,a_time_all,a_exp_new,...&v=4.1&c=b5h-53`. A retake adds `&r=` from 1 to 99. The link reloads and can be shared. A result whose answers belong to a different type redirects to that type and keeps every parameter. A link with no `v`, or with a `c` that is not the current catalog, is scored again with v4.1 at r=0 on the current catalog and shows "We've refreshed these picks to match our current plant list." (`legacy_rescored`). The retake button says "Shuffle my picks". When the next retake would add nothing new it says "Shuffle again" and "You'll see some of the same plants this time." Bloom Chaser and Plant Nerd stay inactive, so they have no result page.

## Plants

`src/data/plants.json` is the catalog. Data validation uses `src/data/plant-schema.v2.2.json`. `plant-schema.v2.1.json` and `plant-schema.v2.json` stay in the repo. Detail pages, `/plants/`, the care guides, and the result-page copy read the catalog at build time. Pet and kid labels use `safetyLabel` in `src/lib/safety-label.ts` and fail closed: `Pet-safe` only when both `pet_safety.cats` and `pet_safety.dogs` are `non_toxic`, `Kid-safe` only when `human_safety.humans` is `non_toxic`. The guide and result markdown keep the editor's sentences. The label slots on plant lines are replaced from the record when the page is built, so a stale "safe" in the file cannot be shown. The `pet_friendly` tag is not a safety label. There is no separate kids field; kid safety is `human_safety`. Schema v2.1 adds the `collector` personality tag. Quiz spec v3.1 scoring ignores any personality tag outside its matching list, including `collector`. Quiz spec v4 lists `collector` as a matching tag, so the live scorer counts it in the soft score.

Optional `human_safety.basis`, `pet_safety.cats_basis`, and `pet_safety.dogs_basis` are each `sourced` or `fail_closed_default`. A missing basis is treated as `sourced`. `fail_closed_default` is valid only when the paired value is `toxic`, and that case is labeled "Kid safety not confirmed" or, when every toxic animal is `fail_closed_default`, "Pet safety not confirmed"; `sourced` keeps the toxic caution. Filters and the scorer do not read basis.

`src/data/catalog.json` is the client subset used to score and render picks: id, names, light, care, water need, pet and human safety, indoor/outdoor, space, humidity, tags, height, and the hero image with author, license, license URL, source URL, attribution, width, and height. A test checks those fields against `plants.json`.

Photos live at `public/images/plants/<id>/hero.jpg`. The record's `images[].path` (`images/plants/<id>/hero.jpg`) is served from that public path. Pages use a plain `<img>` with width, height, and `loading="lazy"`. Attribution (author, license linked to `license_url`, source link) sits under the photo, not on it.

Plant JSON-LD is `schema.org/Thing`. It has no `Product`, `Offer`, price, or rating.

## Quiz and scoring

`src/data/questions.json` and `src/data/types.json` are quiz spec v4.0.0. `src/lib/scorer-v4.ts` is the runtime port of `reference/python/v4/scorer_v4.py`. `src/lib/scorer.ts` remains the v3.1 port and is what v4 calls for the hard safety filters. v3.1 golden cases in `tests/expected.json` still run against that module, including the rule that challenging plants stay out of v3.1 results. v4 does not use that rule.

Result pages score with `src/lib/scorer-v41.ts` (spec v4.1): the v4.0 soft score minus the frozen penalty in `src/data/penalty/b5h-53.json`, then the retake order. The penalty file is also served at `/penalty/b5h-53.json` with a long immutable cache. v4.1 does not change who is eligible. Rooms with 5 or fewer safe plants keep the v4.0 order.

v4 `score` returns the v3 fields plus `type_weights_raw`, `inactive_routes`, `picks` (`id`, `care_level`, `care_label`, `care_badge`, `care_copy`), `family_cap_relaxed`, and `data_errors_excluded`. Care level is not a filter. A missing or invalid `care_level` is `care_data`: the plant is hidden and is not an unlock tip or a limiting constraint. Unlock tips are light, travel, and space only.

`unlock_hints` is filled for a short list and for an empty list, and is empty when status is `ok`. Pets, kids, and `indoor_only` are never hints. They can appear in `limiting_constraints`. A count of 1 uses the singular template; every other count uses the plural.

Hard filters fail closed. Unknown pet safety excludes the plant for everyone. Unknown `water_need` excludes it in production. Unknown human safety excludes it in production when kids or visiting kids were answered. `indoor_outdoor: "both"` still passes, because that is what `scorer.py` does. Botanical family for the two-per-family cap is read from `plants.json` at build time; `catalog.json` does not carry it.

`src/data/fixtures.json` is the fictional 10-plant catalog. `reference/python/fixtures_empty_path.json` is that catalog without `fixture_a`, used only for the empty-result example. `tests/expected.json` is regenerated by `scripts/generate-expected.py` from the v3.1 reference questions and types. The v4 golden cases live in `reference/python/v4/expected_v4.json` and run against that directory's fixtures plus `catalog_snapshot.json` (the 30-plant catalog the spec was measured on), not the live `plants.json`. The kids-only Tough room sentence is still a content-editor TODO.

Answer tiles are resolved by answer id. A missing file renders the answer with its label and no image. Character alt text is `art_alt` on the art-types row for that type id when the art file has it, and the spec `character.alt` until then.

## Affiliate slot

`Disclosure` and `AffiliateLink` are placeholders. The visible line is "Affiliate links coming soon — disclosure placeholder".

When a real href is passed, `AffiliateLink` renders:

```html
<a href="…" rel="sponsored nofollow" target="_blank">…</a>
```

with `Disclosure` beside it. Href values come from Affiliate & Compliance Ops. Do not cloak links or hardcode prices.

## Site URL

`SITE_URL` in `src/lib/site.ts` defaults to `https://plantidote.pages.dev`. Set `NEXT_PUBLIC_SITE_URL` at build time when a domain is confirmed. Share cards and canonical URLs use it. Personal share images are drawn in the browser (1200×630 and 1080×1080) with the visitor's top 3 names. Static files in `public/og/` are the per-type link-preview images (character, type name, blurb, site URL, no plant photos, no invented pick names).
