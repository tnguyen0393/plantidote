# Plantidote quiz spec v3.1

**Product:** Plantidote — a fun "which plant are you" result plus practical, easy-care **indoor** plant picks for beginners.

**Source of truth:** `quiz-spec.v3.1.json`. Official plant contract: `plant-schema.v2.json` and `plant-schema.v2.md` (unchanged). Generator and reference scorer: `v3-src/`. **v3 files are kept intact:** `quiz-spec.v3.json` and `quiz-spec.v3.md` were not edited.

v3.1 is a scoring-and-copy clarification on top of the locked v3 design. Safety and fit filters are unchanged. The kids-only Tough room sentence is still deferred to the content editor.

## v3.1 rulings (for the Quiz Site Engineer)

1. **`ex_tough_room_empty` — fix the example, not the scorer.** The scorer was right. On the full fixture set, those answers return `tough_room_partial` with `fixture_a` (a universal hard-filter survivor: small, low light, low water, easy, pet-safe, kid-safe). On the current 30-plant production catalog, the same tight path (shoebox + week-or-longer travel + pets, even with cave light and kids) returns **3** plants, not 0. A full enumeration of 589,824 combinations on `plants.json` has **0%** zero-match paths. The example now uses a test-only catalog, `v3-src/fixtures_empty_path.json` (the 10 fixtures minus `fixture_a`), so the empty-state payload stays locked. Production matching never drops a plant that passes. The previous full-fixture run is kept as `ex_tough_room_partial_nomad`.

2. **Unlock hints show for both partial (1–4) and empty (0) results.** The v3 spec already said this. The Python scorer only filled `unlock_hints` when the pool was empty; that was a scorer bug. Hints are now computed whenever `status` is `tough_room_partial` or `tough_room_empty`. When `status` is `ok`, `unlock_hints` is `[]`. Hints stay non-safety only (`light`, `care_level`, `travel`, `space`). `indoor_only` was removed from the scorer's hint order so it cannot appear. Pets and kids never appear as unlock tips; they may appear in `limiting_constraints`.

3. **The -2 soft-score term is air humidity, not water_need. No water_need soft penalty.** `humidity_adjust` penalizes a plant that prefers two steps more humid *air* than the room (high vs low): **-2**. A drier-air plant in a more humid room is not penalized (a succulent in a steamy bathroom usually copes). Exact match: **+1**. This asymmetry stays. `water_need` is not part of the soft score. The travel hard filter already removes plants that need more water than the user's absences allow, so those plants never reach soft scoring. There is also no soft penalty for a low-water plant when the user stays home or is a doting / helicopter waterer: travel frequency is not watering style, and overwatering risk is already handled by personality tags (`attention_lover` vs `forgiving_of_neglect`) and `TYPE_BONUS`. Keep it small — do not add a `water_need` term.

4. **Number agreement: `n == 1` → singular, otherwise plural.** Every unlock tip and every count-bearing note template has a singular and a plural form. Agreement is per count, not per sentence: `eligible_count=1` and `would_unlock=3` uses the singular eligible-count phrase and the plural unlock tip.

## Locked decisions (unchanged from v3)

- Six type names are locked. Launch is indoor-only. Visiting kids trigger the human-safety filter. Show the top 5 picks. Keep the optional humidity question. USDA zone / overwintering dropped, not deferred.
- **Tough room! fallback is approved for launch.** When 1–4 plants match, show exactly those plants (existing tough-room tie-break) plus an honest note, including non-safety unlock tips with counts if computable. When zero match, still show the personality type and character, a Tough room! message, non-safety unlock tips with counts if computable, and a "check back, we're adding plants" line. Never pad. Safety and fit rules are unchanged.
- Photos: free, commercially usable licenses with attribution. **NC and ND licenses are prohibited.** Crops and resizes are allowed if noted in attribution (`modifications`, e.g. "cropped"). **No overlays on plant photos.**
- Share card lists at most **3** pick names and **does not include plant photos**. It shows the character, type name, one-liner, up to 3 pick names, and a URL.

## Personality types (6, kept)

1. **The Low-Key Legend** — You thrive on benign neglect — travel days included — and so will your plants.
2. **The Jungle Romantic** — More leaves, more drama, more humidity. Your home is a rainforest in progress.
3. **The Sun Worshipper** — You chase golden hour at the one bright window, and you want a plant that does too.
4. **The Cozy Homebody** — Soft light, soft blankets, soft leaves. Hygge, but make it green.
5. **The Tiny Curator** — Small space, big taste. Every plant is a little sculpture.
6. **The Helicopter Plant Parent** — You'll name it, talk to it, and check on it twice a day. It'll love that.

## Matching

Answers combine to the most restrictive hard rules. Type is the highest weight (ties: array order) and never filters plants. Hard filters: indoor houseplant only; accepted light overlaps what the home can provide; care_level fits time and is never challenging; **travel uses required `water_need` (low|medium|high), not day counts**; sourced pet and kid safety; `space_class` fits. Missing safety or fit data fails closed.

Soft score ranks by tags, type bonus, **air-humidity** adjust, and an easy-care bonus. `water_need` is not a soft-score input. Ties: easier care, then smaller sourced height, then id. Top 5 when 5 or more are eligible. Hard rules are never relaxed.

**Travel from water_need:** never away → any level; weekends → low or medium; a week or longer → low only. Two weeks or more still allows low-need plants, and **always** adds a self-watering-pot or sitter tip.

## Tough room! fallback (locked; v3.1 clarifications in italics)

**When 1–4 plants match** (`tough_room_partial`): show the personality type card, then exactly those plants in the existing tough-room order (care_level ASC, height ASC, id ASC; soft score ignored), plus an honest note. *Non-safety unlock tips with counts are included when `unlock_hints` is non-empty.* The count on the page must match `eligible_count`. Never pad.

**When zero plants match** (`tough_room_empty`): still show the personality type (name, blurb, character). Show no plant cards. Show a Tough room! message, non-safety unlock tips with counts if computable, and the line **Check back — we're adding plants.** Never show a plant that fails a hard rule. Never pad. Never give a pets-or-kids tip.

**Number agreement:** if a count equals 1, use the singular template; otherwise use the plural. Per count, not per sentence.

### Unlock tip templates

| filter | singular (`would_unlock == 1`) | plural |
| --- | --- | --- |
| light | A grow light or a brighter spot would open up {would_unlock} plant that already meets your other must-haves. | A grow light or a brighter spot would open up {would_unlock} plants that already meet your other must-haves. |
| care_level | A little more weekly care time would open up {would_unlock} plant that already meets your other must-haves. | A little more weekly care time would open up {would_unlock} plants that already meet your other must-haves. |
| travel | A self-watering pot would open up {would_unlock} plant that already meets your other must-haves. | A self-watering pot would open up {would_unlock} plants that already meet your other must-haves. |
| space | A bit more room would open up {would_unlock} plant that already meets your other must-haves. | A bit more room would open up {would_unlock} plants that already meet your other must-haves. |

### Eligible-count templates

| id | singular (`eligible_count == 1`) | plural |
| --- | --- | --- |
| only_n_handle_setup | Only {eligible_count} plant on our list can safely handle this setup | Only {eligible_count} plants on our list can safely handle this setup |
| we_found_n_keep_up | We found {eligible_count} plant that can safely keep up with how often you're away. | We found {eligible_count} plants that can safely keep up with how often you're away. |
| only_n_pet_friendly | Only {eligible_count} plant is safely pet-friendly for this home, and we're not going to pad the list. | Only {eligible_count} plants are safely pet-friendly for this home, and we're not going to pad the list. |

**Engineer payload** (needed to write the note without re-running filters in the UI): `status` (`ok` | `tough_room_partial` | `tough_room_empty`); `eligible_count` (must equal the plants array length when status is not `ok`, and the result list length is `min(5, eligible_count)` when `ok`); `plants` (exactly the shown eligible set, already ordered; empty when zero) — the reference scorer also returns `top_plants` as the same id list; `limiting_constraints` as `{id, excluded_count, plain_words}` — hard filters including safety; `unlock_hints` as `{filter, would_unlock, tip_plain_words}` — non-safety only, computed for partial and empty, in order light, care_level, travel, space, counting plants whose only failing filter is that one, omit zeros, show up to the top 2, never pets/kids/indoor_only, `tip_plain_words` already number-agreed; `long_absence_tip` unchanged.

Invariants INV-14..INV-18 and `v3-src/fallback_tests.py` / `v3-src/validate_invariants.py` lock the honest count, the zero-match type+character+check-back path, unlock-hint scope and timing, number agreement, and the no-photo share card.

## Corrected empty / partial examples

**`ex_tough_room_partial_nomad`** (full fixtures; this is what the old `ex_tough_room_empty` actually computed):

- Answers: `a_light_cave`, `a_time_some`, `a_travel_nomad`, `a_pets_cat`, `a_kids_visit`, `a_place_desk`, `a_space_shoebox`, `a_air_normal`, `a_love_curate`, `a_wk_blanket`
- Result: `result_type=tiny_curator`, `status=tough_room_partial`, `eligible_count=1`, `plants=["fixture_a"]`, `long_absence_tip=true`
- Unlock hints: light → 1, travel → 1 (singular tips). `space` also unlocks 1 but loses the top-2 tie on filter order.

**`ex_tough_room_empty`** (test-only catalog `fixtures_empty_path.json` = fixtures minus `fixture_a`; same answers):

- Result: `status=tough_room_empty`, `eligible_count=0`, `plants=[]`, `result_type=tiny_curator`, `long_absence_tip=true`
- Unlock hints: light → 1, travel → 1 (singular tips)
- Check-back line: `Check back — we're adding plants.`

**Same answers on the current 30-plant production catalog** (`preview_tight_nomad_shoebox_pets_kids`): `status=tough_room_partial`, `eligible_count=3`, plants `emerald-ripple-peperomia`, `haworthiopsis-attenuata`, `red-edged-peperomia`. Unlock hints: travel → 3 (plural), light → 1 (singular). This is why a production empty example does not exist.

## Coverage

v3.1 rulings do not change hard filters or the soft-score formula, so eligible-count buckets are unchanged. A confirmation pass on the current 30-plant `plants.json` (589,824 combinations) matches `plant-quiz-data/coverage/coverage_after_batch2.md`:

- 5 picks: **74.65%** (440,320)
- 1–4 picks: **25.35%** (149,504)
- 0 picks: **0.0%** (0)

This was not a new official coverage pass. `v3-src/coverage_results.json` is from an earlier 4-plant era and was not copied into the v3.1 spec.

## Runners

```
python3 /workspace/plant-quiz/v3-src/fallback_tests.py
python3 /workspace/plant-quiz/v3-src/validate_invariants.py
python3 /workspace/plant-quiz/v3-src/assemble.py   # writes quiz-spec.v3.1.json only
```

## What is still open

Art style for question pictures and the six characters is still with Ivy. The kids-only Tough room sentence is with the content editor. The current catalog has no zero-match path; Tough room! still applies to the 25.35% of paths that return 1–4 plants.
