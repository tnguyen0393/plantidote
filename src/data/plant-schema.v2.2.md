# Plant schema v2.2

Changes from v2.1 (2026-11-27): adds an optional, purely additive set of safety-basis fields so the site can show "Safety not confirmed" instead of "Toxic" when a `toxic` value is only a fail-closed default. The fields and enum are:

- `human_safety.basis`
- `pet_safety.cats_basis`
- `pet_safety.dogs_basis`
- each `sourced` | `fail_closed_default`

`human_safety` and `pet_safety` are already objects (`humans` / `cats` / `dogs` remain `toxic` | `non_toxic` strings). The least disruptive shape is optional sibling fields on those objects, so existing records stay valid and Ivy's dotted names map literally. Matching and hard filters are unchanged: both basis values still count as toxic, and a missing basis is allowed (legacy; display treats it as sourced). `fail_closed_default` is only valid when the paired value is `toxic`, encoded with JSON Schema if/then. This version also fixes two v2.1 leftovers: the notes body now says schema v2.2 and points at `plant-schema.v2.2.json`, and `personality_tag.description` mentions `collector`.

# Plantidote plant schema v2.2 (indoor launch)

**Machine-readable contract:** `plant-schema.v2.2.json` (JSON Schema draft 2020-12). Plant Data Curator builds launch `plants.json` to this file. plant-schema v2 and v2.1 are kept but superseded for new records. v2.1 records without basis fields remain valid.

Launch is **indoor houseplants only**. `usda_hardiness_zones` and `overwintering` are removed. Do not invent unsourced care or safety claims.

## Why `indoor_outdoor` is kept, not dropped
The field remains, required, with the single allowed value `indoor`. That makes the catalog invariant explicit (`every plant.indoor_outdoor === "indoor"`), and a later schema can reopen outdoor values without adding a new field. Recode former `both` houseplants to `indoor`. Omit outdoor-only records from this file.

## Field table (changes from v1 / v2 / v2.1 are marked)

| Field | Type / values | Required | Meaning |
|---|---|---|---|
| `id` | kebab-case slug | yes, unique | Final tie-break, lexicographic ASC |
| `common_name`, `scientific_name`, `family` | string | yes | Display and identity |
| `other_common_names` | string[] | yes, may be empty | Alternate names |
| `care_level` | easy \| moderate \| challenging | yes, no null | All levels matched (quiz v4); every pick shows its care-level label |
| `light` | array of low \| medium \| bright_indirect \| partial_shade \| full_sun | yes | Every indoor condition the plant accepts. `full_sun` means a direct-sun window or sill |
| `water_cadence` | `{description, cadence}` | yes | Qualitative care copy. Cadence is let_soil_dry_out \| let_top_inch_dry \| keep_evenly_moist |
| **`water_need`** | **low \| medium \| high** | **yes, new in v2** | **Travel filter. Assign from sourced qualitative language using the table below. Never invent a day count.** |
| `water_interval_days` | integer 1–60, or null | **optional**, informational only | Store only if a source actually states a number. **Not used by the matcher.** |
| `humidity` | low \| average \| high, or null | field required; null allowed if unsourced | Soft score only |
| `mature_size` | inches + context `indoor` | yes | Sourced dimensions. Matching uses `space_class` |
| `space_class` | small \| medium \| large | yes | Typical beginner-kept indoor footprint |
| `indoor_outdoor` | `indoor` only | yes | Launch invariant |
| `pet_safety` | cats/dogs: toxic \| non_toxic; optional `cats_basis`, `dogs_basis`: sourced \| fail_closed_default | yes, **no nulls** on cats/dogs | Unsourced pet safety is never recommendable. A plant is pet-safe only if both cats and dogs are `non_toxic`. Basis fields are display-only (v2.2) |
| `human_safety` | humans: toxic \| non_toxic; optional `basis`: sourced \| fail_closed_default | yes, no null on humans | Visiting kids trigger this filter. Do not infer from pet_safety. Basis is display-only (v2.2) |
| `personality_tags` | controlled vocab (includes `collector` since v2.1), min 1 | yes | Soft scoring. `collector` = an unusual pattern, form or growth habit that people ask about. `pet_friendly` and `outdoor_gardener` are not matching tags |
| `images` | array of image objects, min 1 | yes | Result-page / guide photos only (not the share card). `alt` and `attribution_text` required. Optional `modifications`: cropped \| resized |
| `sources`, `flags` | per-field citations; issue flags | yes | `sources` must include `water_need` |

Removed vs v1: `usda_hardiness_zones`, `overwintering`.

## Safety-basis fields (v2.2)

**Shape decision.** In v2 / v2.1, `human_safety` and `pet_safety` are objects, not plain `toxic` | `non_toxic` strings. Replacing those objects would have broken the contract. The additive shape is optional sibling fields on the existing objects, so current `humans` / `cats` / `dogs` values stay valid.

**Exact JSON paths** (Ivy's dotted names map literally):

| Requested name | JSON path | Paired value |
|---|---|---|
| `human_safety.basis` | `human_safety.basis` | `human_safety.humans` |
| `pet_safety.cats_basis` | `pet_safety.cats_basis` | `pet_safety.cats` |
| `pet_safety.dogs_basis` | `pet_safety.dogs_basis` | `pet_safety.dogs` |

Enum on each basis field: `sourced` | `fail_closed_default`. The fields are not required.

**Rules**

- `fail_closed_default` is only valid when the paired value is `toxic`. JSON Schema `if`/`then` on each parent object enforces this. `sourced` is valid with either `toxic` or `non_toxic`.
- A missing basis means unknown. Display treats a missing basis as `sourced`, because this is a legacy record.
- Matching and hard filters are unchanged and stay byte-for-byte identical. Both basis values still count as toxic. The filter looks only at `humans` / `cats` / `dogs`.
- Display: show "Safety not confirmed" instead of "Toxic" when the basis is `fail_closed_default`. Show "Toxic" when the basis is `sourced` or missing and the value is `toxic`.
- A plant is pet-safe only if both `pet_safety.cats` and `pet_safety.dogs` are `non_toxic`. The matcher still applies this per household (cats-only answers filter on cats, dogs-only on dogs, both-pets on both).

## water_need mapping table
Apply to sourced `water_cadence.cadence` and `water_cadence.description`. If signals disagree, assign the **wetter** level (high > medium > low) so the travel filter stays conservative. Flag conflicts for review. Never invent `water_interval_days` to decide this field.

| Level | Maps from (examples) |
|---|---|
| **low** | Cadence `let_soil_dry_out`. "Let soil dry out completely / dry out between waterings." "Drought tolerant / water sparingly / infrequent watering / extended drought." "Water very moderately / water when the soil is dry / prefers dry soil." |
| **medium** | Cadence `let_top_inch_dry`. "Let the top inch, top 1–2 in, top half, or top quarter to one-third dry." "Allow the surface or top to dry / dry on top but not throughout / dry slightly between waterings." |
| **high** | Cadence `keep_evenly_moist`. "Keep evenly or consistently moist / keep the soil moist." "Do not allow soils to dry out / never allowed to dry out." "Grows best in or prefers moist soil" when that is a watering instruction. |

**Do not map as high:** "grows more lushly in moist soil" or "best growth occurs in moist locations" (preference notes). "Never allow the plant to completely dry out" when the same record also says drought / infrequent watering / dry out between waterings (a desiccation caveat, not keep-evenly-moist). "Water regularly" alone is not a level. "Do not allow soils to dry out" is high; do not also parse the inner words as a low "allow soils to dry out" signal.

The matcher: never away → any level; weekends → low or medium; a week or longer → low only; two weeks or more → low only, plus a self-watering-pot or sitter tip (the pool is not emptied).

A deterministic engine is in `/workspace/plant-quiz/v3-src/water_need_map.py`. Projected assignments for current indoor records are in `quiz-spec.v3.json` under `validation.coverage.projected_water_need_assignments`. Please confirm conflict rows before storing `water_need`.

## images[] and licenses
Each image requires: `path`, `alt`, `source_url`, `license`, `license_url`, `author`, `attribution_text`. Optional `role`: hero, thumbnail, or detail. Optional `modifications`: an array of `cropped` and/or `resized`.

These photos are for the **result page and plant guides**. They are not used on the share card (the share card is the character, type name, one-liner, up to 3 pick names, and a URL).

**Allowlist** (SPDX-like and Wikimedia Commons display forms): CC0-1.0 / CC0 1.0 / CC0; public-domain / Public domain / Public domain (PD-self) / PD-self / PDM / CC-PDDC; CC-BY-4.0 / CC BY 4.0 (and 3.0, 2.0); CC-BY-SA-4.0 / CC BY-SA 4.0 (and 3.0, 2.0).

**Excluded:** any NC (non-commercial) license **and** any ND (no derivatives) license, including BY-ND, BY-NC, BY-NC-SA, and BY-NC-ND, in SPDX or Commons display form.

**Crops and resizes** are allowed. If a file was cropped or resized, list that in `modifications` and note it in `attribution_text` (for example, "Photo by Mokkie / Wikimedia Commons / CC BY-SA 3.0, cropped"). **Overlays, compositing, and text or graphics on the plant photo are not allowed.** Attribution is required even for CC0 and public domain.

Current Curator photos already use "CC BY 4.0", "CC BY 3.0", "Public domain (PD-self)", and "CC BY-SA 3.0"; those strings are in the allowlist.

## Migration from the current snapshot
`plants.json` currently has 4 migrated indoor records and still contains zone fields to drop. `plants.indoor-omitted.json` holds 21 indoor records that need `water_need`, `space_class`, `human_safety`, and `images`. Recode `both` → `indoor`. Omit outdoor-only records. Confirm projected `water_need` values, especially conflicts. Fill pet-safety and care_level nulls. Do not invent day counts.

Existing catalog records without basis fields remain valid against v2.2. To opt a fail-closed toxic default into the new display, set the matching basis to `fail_closed_default` only when the paired value is `toxic`.
