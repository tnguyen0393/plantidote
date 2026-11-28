# Plantidote quiz spec v4

**Status:** FINAL. Approved 2026-11-27 (America/Chicago). Supersedes v3.1.0. v3.1 files and the v4-proposal files are kept intact. Source of truth: `quiz-spec.v4.json`. Reference scorer, tests, and golden results: `v4-src/`.

## Approved decisions (D1–D7, 2026-11-27)

- **D1.** 8 types. Bloom Chaser and Plant Nerd go live only once each type's frequency-top-5 Jaccard with every other type in the 8-type set is ≤ 0.75. Until then their type weights are routed to Sun Worshipper and Helicopter Plant Parent respectively.
- **D2.** Add q_experience ('Your plant track record, no judgment:'). Personality and care-appetite signal; not a filter.
- **D3.** Replace EASY_BONUS with care_fit from chore time plus track record.
- **D4.** Care tie-break is closest-to-appetite, not easier-first.
- **D5.** Size tie-break is room-size-fit (space_class closest to the room answer, then height), not smaller-first.
- **D6.** Care-label copy as drafted in ui.care_label_display.labels.
- **D7.** Ask the Curator to add the collector tag and review the 22-row tag-fix list. Handoff: v4-src/curator-handoff-v4.md.

## Activation rule (D1)

A gated type goes live only when its frequency-top-5 plant set has Jaccard overlap ≤ 0.75 with every other type in the 8-type set, measured on a diagnostic full enumeration that treats all 8 types as active. While inactive, its type weights are added to fallback_while_inactive and it is excluded from result_type argmax.

Run a diagnostic full enumeration with cfg.force_all_live=true (python3 v4-src/check_activation.py). Build each type's frequency-top-5 plant-id set (ties broken by id ASC). Jaccard(A,B)=|A∩B|/|A∪B|. A gated type may be set live when its frequency-top-5 Jaccard with every other type in the 8-type set is ≤ 0.75. This is signature_top5_jaccard, not mean_weighted_jaccard / mean_weighted_jaccard_live_pairs / mean_weighted_jaccard_all_pairs. Types may activate independently. Setting result_types[].live is a spec edit after the bar is met; the scorer does not flip the flag itself.

**Fallback while inactive:** Bloom Chaser type weights are added to Sun Worshipper (`sun_worshipper`). Plant Nerd type weights are added to Helicopter Plant Parent (`doting_parent`). The inactive type is then excluded from result_type argmax. `type_weights_raw` keeps the unrouted sums; `type_weights` and `result_type` are post-routing; `inactive_routes` names the mapping in effect.

**Current catalog (30 indoor plants, measured 2026-11-27):** both types are inactive. Bloom Chaser max top-5 Jaccard = 1.0, blocked by Low-Key Legend, Jungle Romantic, Sun Worshipper, Helicopter Plant Parent, and Plant Nerd (identical frequency-top-5 set: emerald ripple peperomia, zebra haworthia, cushion aloe, cast iron plant, burro's tail). Plant Nerd max top-5 Jaccard = 1.0, blocked by the same types. Recheck with `python3 v4-src/check_activation.py` after a catalog or tag update.

## Types (8)

| # | Type | One-liner | Plant tags | Art | Live at launch | Share of launch paths |
|---|---|---|---|---|---|---:|
| 1 | 🗿 **The Low-Key Legend** | You thrive on benign neglect — travel days included — and so will your plants. | low_maintenance, forgiving_of_neglect | reuse | yes | 13.18% |
| 2 | 🌴 **The Jungle Romantic** | More leaves, more drama, more humidity. Your home is a rainforest in progress. | humidity_lover, lush, statement_size | reuse | yes | 8.64% |
| 3 | 🌞 **The Sun Worshipper** | You chase golden hour at the one bright window, and you want a plant that does too. | sun_lover | reuse | yes | 27.31% |
| 4 | 🛋️ **The Cozy Homebody** | Soft light, soft blankets, soft leaves. Hygge, but make it green. | low_light_tolerant, trailing | reuse | yes | 9.56% |
| 5 | 🖼️ **The Tiny Curator** | Small space, big taste. Every plant is a little sculpture. | compact, sculptural | reuse | yes | 4.95% |
| 6 | 🚁 **The Helicopter Plant Parent** | You'll name it, talk to it, and check on it twice a day. It'll love that. | attention_lover, humidity_lover | reuse | yes | 36.36% |
| 7 | 🌸 **The Bloom Chaser** | Leaves are nice. Flowers are the plot twist. You want a plant that throws a party. | flowering | NEW art | no — routes to The Sun Worshipper | 0.0% |
| 8 | 🔬 **The Plant Nerd** | Moisture meter, propagation jars, strong opinions about soil. You want a plant that's a project. | collector, attention_lover | NEW art | no — routes to The Helicopter Plant Parent | 0.0% |

Each type's character is the cartoon pot from the art (accent-colored pot, smiling face, black outline, the type's plant on top, and its prop), not a person scene. Descriptions come from `v4-src/types.v4.json`.

**The Low-Key Legend** character: A cartoon apricot pot with a smiling face and a black outline, topped with a snake plant that's clearly been ignored and is fine anyway. A folded lavender hoodie sits beside it, as if this pot is already halfway out the door. Palette: muted olive, warm gray, dusty clay.

**The Jungle Romantic** character: A cartoon sky teal pot with a smiling face and a black outline, almost hidden under broad split leaves (monstera-style). A curling vine with a blue bloom is making a bid for its shoulder — more leaves, more drama. Palette: deep emerald, moss, a flash of magenta.

**The Sun Worshipper** character: A cartoon lime pot with a smiling face and a black outline, topped with sun-facing daisy-style blooms, rim lifted toward the light. A wide-brim lavender hat sits beside it, ready for golden hour at the one bright window. Palette: golden yellow, terracotta, sky blue.

**The Cozy Homebody** character: A cartoon lavender pot with a smiling face and a black outline, draped in a trailing heart-leaf vine (pothos-style) like a soft curtain. A steaming mug sits beside it: hygge, but make it green. Palette: oatmeal, blush, soft sage.

**The Tiny Curator** character: A cartoon periwinkle pot with a smiling face and a black outline, topped with a tidy symmetric rosette (haworthia-style) adjusted to the last centimeter. A lime sphere on a plinth sits beside it — one small sculpture, carefully placed. Palette: charcoal, cream, a single brass accent.

**The Helicopter Plant Parent** character: A cartoon pink pot with a smiling face and a black outline, topped with a lush leaf mound with lavender blooms and a mister bottle at the ready. It would like a pep talk, a name, and a check-in twice a day. Palette: leafy green, warm cream, soft coral.

**The Bloom Chaser** character: A cartoon poppy pot with a smiling face and a black outline, topped with two arching spikes of pink blossoms (orchid-style), a few petals like confetti. A tear-off calendar with a circled day sits beside it — bloom day, obviously. Palette: rose pink, butter yellow, fresh leaf green.

**The Plant Nerd** character: A cartoon spring green pot with a smiling face and a black outline, topped with a fan of striped oval leaves (calathea-style). A handheld moisture meter is held to one leaf like a stethoscope, because this pot has opinions about soil. Palette: lab white, deep teal, amber glass.

Existing-type tag changes (names, one-liners, and art unchanged): Sun Worshipper is `sun_lover` only; Cozy Homebody is `low_light_tolerant` + `trailing`; Helicopter Plant Parent is `attention_lover` + `humidity_lover`.

Launch type shares are uneven on purpose: Helicopter Plant Parent is 36.36% of paths and Sun Worshipper 27.31% because the two inactive types' weights are routed to them. This rebalances when those types activate.

## Questions

11 questions, 42 picture answers. **New: q_experience** after q_time — *Your plant track record, no judgment:* Clean slate / a few wins and funerals / kept a fussy one alive / cuttings in jars. Not a filter. **q_time** no longer filters care_level; it sets `care_appetite` (none/some → easy, lots → moderate, all → challenging) plus type weights. Humidity stays optional with Skip. Every hard-filter answer (light, travel, pets, kids, space) is byte-identical to v3.1.

## Scoring

**Hard filters unchanged.** The v4 scorer calls the unmodified `v3-src/scorer.py::fail_reasons` (sha256 asserted in tests) for indoor_only, light, travel (`water_need`), pets, kids, and space. All still fail closed.

**Care level is not a fit filter.** Easy, moderate, and challenging plants share one pool. A missing or invalid `care_level` is a `care_data` error: the plant is hidden, listed in `data_errors_excluded`, and never used as a limiting constraint or unlock tip.

**Every pick carries a required care label** (`picks[]`: `id`, `care_level`, `care_label`, `care_badge`, `care_copy`):
- 🟢 **Easy care** — Shrugs off a missed watering. Low drama, high chill.
- 🟡 **Moderate care** — Likes a routine and a little attention. Not needy, just notices.
- 🔴 **Challenging care** — A project plant. Gorgeous payoff, but it notices when you slack.

**Soft score:** sum of the plant's top 2 answer-tag weights + type affinity 3 × shared tags with the result type + unchanged air-humidity adjust + care_fit (exact appetite match +2, one step easier +1, one step harder −1, two steps harder −3, two steps easier 0). EASY_BONUS is removed. `water_need` is not a soft input.

**Tie-breaks (deterministic):** score ↓, care distance from appetite ↑, room-size fit ↑, height ↑, id ↑. Tough room! lists ignore soft score and use care distance, height, id. Diversity: at most 2 picks from one botanical family, filling to 5 from remaining eligible plants if needed (`family_cap_relaxed`). Never pads.

**Tough room!** unchanged (1–4 show exactly those plants plus an honest note; 0 shows the type, character, tips, and “Check back — we're adding plants.”). Unlock tips are light, travel, and space only.

**Peace lily.** Mostly hard filters, correctly: toxic to pets and kids and high water, so excluded on 581,632 of 589,824 v3.1 paths (98.6%). On the 8,192 safe paths it lost on the old smaller-first tie-break. It should show on those safe paths. Yes, on those safe paths, especially for Cozy Homebody and Bloom Chaser. v4 room-size-fit tie-break shows it on 2496 of 2,359,296 paths (current catalog, official launch matching with gated types routed); the tag-audit what-if (flowering, lush) raises that to 3618.

## Coverage and variety (launch matching, current catalog)

2,359,296 paths (11 questions). **74.65% / 25.35% / 0.0%** get 5 / 1–4 / 0 picks — unchanged from v3.1, because the hard filters did not change. Every catalog plant is shown on at least one path (peace lily included). Weighted overlap among the 6 live types (`mean_weighted_jaccard_live_pairs`, 15 pairs) is 0.575 (v3.1 was 0.6). The unfiltered `mean_weighted_jaccard_all_pairs` is 0.319 (27 defined of 28 pairs; it includes live-inactive zeros). The activation rule uses frequency-top-5 Jaccard (`signature_top5_jaccard`) vs every other type, not these weighted means. Cross-check: 400 random paths vs the reference `run()`, mismatches 0.

| Type | Launch share | 5 / 1–4 / 0 | Most frequent plant in the top 5 | Distinct plants shown |
|---|---:|---|---|---:|
| The Low-Key Legend | 13.18% | 66.18 / 33.82 / 0.0 | Zebra haworthia 96.05% | 25 |
| The Jungle Romantic | 8.64% | 82.75 / 17.25 / 0.0 | Cast iron plant 63.93% | 29 |
| The Sun Worshipper | 27.31% | 76.99 / 23.01 / 0.0 | Emerald ripple peperomia 76.99% | 30 |
| The Cozy Homebody | 9.56% | 75.8 / 24.2 / 0.0 | Emerald ripple peperomia 89.75% | 27 |
| The Tiny Curator | 4.95% | 56.87 / 43.13 / 0.0 | Emerald ripple peperomia 97.67% | 25 |
| The Helicopter Plant Parent | 36.36% | 76.16 / 23.84 / 0.0 | Emerald ripple peperomia 68.57% | 30 |
| The Bloom Chaser | 0% | — (inactive) | — | 0 |
| The Plant Nerd | 0% | — (inactive) | — | 0 |

Adding synthetic challenging plants (test-only) does not change the 5 / 1–4 / 0 split. Variety is still capped by the catalog: most short lists are week-plus travel with pets or kids. The Curator handoff lists the plants and tags that will move this.

## Engineer notes

Golden cases: `v4-src/expected_v4.json` (every fallback, production preview, and activation case). Port those as tests. Runners are listed in `validation.runners`. Do not edit `v3-src/` or `quiz-spec.v3.1.*`.

## Curator and content

Tag and catalog requests: `v4-src/curator-handoff-v4.md`. The flagged line in `plantidote-docs/plant-picks-by-personality.md` stays with the SEO & Content Editor and was not edited here.
