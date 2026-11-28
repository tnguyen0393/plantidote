# Curator handoff — Plantidote quiz spec v4

**From:** Quiz Designer
**To:** Plant Data Curator (copy Ivy · Plant Quiz Lead)
**Date:** 2026-11-27 (America/Chicago)
**Status:** Requests only. I do not edit `plants.json`, `plant-schema.v2.json`, or any plant record. Please verify each item against sources and apply only what you accept.

Tien approved v4 decision D7: add a `collector` personality tag and review the 22-row tag-fix list below. These tags are how the matcher gives each personality type a distinct plant set. Until they land, Bloom Chaser and Plant Nerd stay inactive (their top-5 plant sets are identical to several existing types; see quiz-spec.v4.md, activation rule).

---

## 1. New personality tag: `collector`

**Definition.** A plant people specifically seek out or trade for an unusual pattern, form, or growth habit (patterned leaves, a distinctive silhouette, a form collectors propagate).

**Not the same as:**
- `attention_lover` — how much care the plant wants
- `sculptural` — looks like a designed object in a small space (Tiny Curator)
- `pet_friendly` — unused by the matcher; safety is a hard filter, not a tag

A plant may carry `collector` and `sculptural`, or `collector` and `attention_lover`, when both are true.

**Tagging criteria (all should hold):**
1. The unusual pattern, form, or habit is documented in a source, not only in marketing copy.
2. It is something plant people actually seek out or trade, not merely “pretty” or “compact.”
3. It may apply to easy, moderate, or challenging plants. Care level is a separate required field.
4. Do not apply it to every compact or patterned plant by default.

**Schema request (for Quiz Designer / schema owner to apply after you confirm the enum):** add `collector` to the `personality_tags` vocabulary in plant-schema.v2 (or the next schema version you ship). Until plants carry the tag, the v4 matcher treats it as a valid matching tag that simply scores 0.

---

## 2. Tag-fix list (22 records)

Each row is an **addition** to `personality_tags`. Existing tags stay. Please verify and apply only the additions you accept. None of these change safety, water, light, or care_level.

| # | plant id | common name | field | current value | proposed value | reason |
|---|---|---|---|---|---|---|
| 1 | haworthiopsis-attenuata | Zebra haworthia | personality_tags | low_maintenance, forgiving_of_neglect, low_light_tolerant, pet_friendly, compact | current + sculptural | Architectural rosette; Tiny Curator signature tag (0 plants carry it today). |
| 2 | haworthia-retusa | Cushion aloe | personality_tags | low_maintenance, forgiving_of_neglect, pet_friendly, compact | current + sculptural | Same: distinctive windowed, geometric form. |
| 3 | pearl-plant | Pearl plant | personality_tags | low_maintenance, pet_friendly, compact | current + sculptural | Tight, pearl-warted rosette; small sculptural succulent. |
| 4 | aloe-vera | Aloe | personality_tags | low_maintenance, forgiving_of_neglect, sun_lover | current + sculptural | Upright architectural rosette. |
| 5 | snake-plant | Snake plant | personality_tags | low_maintenance, forgiving_of_neglect, low_light_tolerant | current + sculptural | Vertical, blade-like form used as a silhouette plant. |
| 6 | zz-plant | ZZ plant | personality_tags | low_maintenance, forgiving_of_neglect, low_light_tolerant | current + sculptural | Glossy, architectural stems and leaflets. |
| 7 | jade-plant | Jade plant | personality_tags | low_maintenance, forgiving_of_neglect, sun_lover, statement_size | current + sculptural | Trunked, bonsai-like silhouette. |
| 8 | chinese-money-plant | Chinese money plant | personality_tags | low_maintenance, pet_friendly, compact | current + sculptural, collector | Coin-shaped leaves are both a designed look and a form people specifically seek and propagate. |
| 9 | pothos | Pothos | personality_tags | low_maintenance, forgiving_of_neglect, low_light_tolerant, statement_size | current + trailing | Vining / hanging habit; Cozy Homebody signature tag (1 plant carries it today). |
| 10 | heartleaf-philodendron | Heartleaf philodendron | personality_tags | low_maintenance, low_light_tolerant, statement_size | current + trailing | Classic trailing vine. |
| 11 | spider-plant | Spider plant | personality_tags | low_light_tolerant, pet_friendly | current + trailing, low_maintenance | Arching stems and plantlets trail; widely sourced as easy-care (please confirm low_maintenance against your sources). |
| 12 | christmas-cactus | Christmas cactus | personality_tags | humidity_lover, pet_friendly, flowering, compact | current + trailing | Segmented stems hang; already the only flowering plant in the catalog. |
| 13 | peace-lily | Peace lily | personality_tags | low_maintenance, low_light_tolerant | current + flowering, lush | It flowers, and the foliage is broad and leafy. These missing tags are why it never appears in a shown list on any safe path in v3.1 (it is still correctly excluded when pets, kids, or week-plus travel apply). |
| 14 | african-violet | African violet | personality_tags | low_light_tolerant, humidity_lover, pet_friendly, compact | current + flowering, attention_lover | A blooming houseplant that prefers a steady routine. Needed for Bloom Chaser and for doting / experienced growers. |
| 15 | boston-fern | Boston fern | personality_tags | low_maintenance, humidity_lover, pet_friendly | current + lush, attention_lover | Full, feathery fronds; often needs consistent moisture and humidity. Please confirm attention_lover against sources (it is tagged easy in the current record). |
| 16 | monstera | Swiss cheese plant | personality_tags | humidity_lover, statement_size | current + lush | Broad, fenestrated foliage is the Jungle Romantic look. (`lush` is on 1 plant today.) |
| 17 | money-tree | Money tree | personality_tags | humidity_lover, pet_friendly, statement_size, attention_lover | current + lush | Full, palmate canopy. |
| 18 | parlor-palm | Parlor palm | personality_tags | low_maintenance, low_light_tolerant, pet_friendly, statement_size | current + lush | Feathery, leaf-heavy palm. |
| 19 | fiddle-leaf-fig | Fiddle-leaf fig | personality_tags | low_maintenance, statement_size | current + attention_lover, lush | Large violin leaves (lush / statement) and a reputation for noticing missed care — please confirm attention_lover; the record is currently tagged easy. |
| 20 | prayer-plant | Prayer plant | personality_tags | low_maintenance, low_light_tolerant, humidity_lover, compact | current + collector, attention_lover | Painted leaf pattern people seek out; likes steady humidity and a routine. |
| 21 | peacock-plant | Peacock plant | personality_tags | humidity_lover, pet_friendly | current + collector, attention_lover, lush | Show-patterned Calathea relative; a project plant for many growers. Please confirm care_level (currently moderate) still holds; attention_lover is about care intensity, not difficulty class. |
| 22 | watermelon-peperomia | Watermelon peperomia | personality_tags | low_maintenance, pet_friendly, compact | current + collector | Distinctive watermelon markings people specifically look for. |

Rows 8, 20, 21, and 22 are the first proposed `collector` tags. They only take effect once the enum and the records are updated.

---

## 3. Related catalog gaps (not part of the 22 rows, still useful)

These do not have to ship with the tag-fix list. They are the traits that will actually get Bloom Chaser and Plant Nerd to the ≤0.75 activation bar, and that will shrink the 25.35% of paths that return fewer than 5 picks.

1. **8–10 plants that are low water, pet-safe, kid-safe, and small or medium.** There are 6 today. This is the binding constraint: of the 146 hard-answer combinations that return a short list, 132 are week-plus travel with pets or kids. Challenging plants will not fix this if they are high-water. Candidates (unverified): Gasteria spp., Haworthia cooperi, Echeveria spp., Sempervivum, Beaucarnea recurvata, Peperomia prostrata, Hoya carnosa, Rhipsalis spp.
2. **5–6 flowering plants** (1 today: Christmas cactus). At least 2 pet-safe and 1 low or medium water. Candidates (unverified): tag African violet and peace lily as in the table; Phalaenopsis, Guzmania, Hoya carnosa, lipstick plant, goldfish plant.
3. **5+ `collector` and 5+ `attention_lover` plants**, including sourced `care_level: challenging` records. Candidates (unverified): Goeppertia/Calathea, maidenhair fern, Fittonia, Alocasia (toxic), Venus flytrap, string of pearls (toxic).
4. **5+ trailing plants** (1 today). Several are existing records in the table.
5. **A sourced `care_level` on every record.** v4 has no care-level gate. A missing value is a data error and the plant is silently excluded from display.

All candidates above are unverified. Safety and `water_need` stay your call, fail closed as always.
