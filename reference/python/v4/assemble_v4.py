#!/usr/bin/env python3
"""Assemble quiz-spec.v4-proposal.json and .md. Writes only those two files.
v3.1 files are read, never written."""
import json
import sys
from copy import deepcopy
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import scorer_v4 as s4  # noqa: E402
from constants_v4 import (  # noqa: E402
    CARE_LABELS, CARE_FIT, CARE_APPETITE_BY_TIME, EXPERIENCE_APPETITE_STEP, TYPE_AFFINITY,
    ANSWER_TAG_CAP, MAX_PER_FAMILY, TAG_VOCAB_V4, MATCHING_TAGS_V4, UNLOCK_TIP_TEMPLATES,
    ELIGIBLE_COUNT_TEMPLATES, CHECK_BACK_LINE, LONG_ABSENCE_TIP_MESSAGE, PLAIN_WORDS,
)

OUT = Path("/workspace/plant-quiz")
V31 = json.loads((OUT / "quiz-spec.v3.1.json").read_text())
Q = json.loads((HERE / "questions.v4.json").read_text())
T = json.loads((HERE / "types.v4.json").read_text())
R = json.loads((HERE / "results" / "variety_report.json").read_text())
S = R["scenarios"]
SIX = ["low_key_legend", "jungle_romantic", "sun_worshipper", "cozy_homebody", "tiny_curator", "doting_parent"]
TNAME = {t["id"]: t["name"] for t in T}


def wj6(m):
    v = [x for p, x in m["weighted_jaccard"].items() if all(k in SIX for k in p.split("|"))]
    return round(sum(v) / len(v), 3), max(v)


def summary(name):
    m = S[name]
    six_mean, six_max = wj6(m)
    return {
        "description": m["description"],
        "paths": m["paths"],
        "catalog_size": m["catalog_size"],
        "coverage": m["overall"],
        "weighted_jaccard_mean_all_types": m["mean_weighted_jaccard"],
        "weighted_jaccard_max_all_types": m["max_weighted_jaccard"],
        "weighted_jaccard_mean_original_six": six_mean,
        "weighted_jaccard_max_original_six": six_max,
        "top5_set_jaccard_mean": m["mean_pairwise_jaccard"],
        "never_shown": m["never_shown"],
        "care_mix_of_shown_picks_pct": m.get("care_mix_of_shown_picks_pct"),
        "care_mix_on_low_chore_paths_pct": m.get("easy_appetite_paths_care_mix_pct"),
        "pct_paths_with_any_challenging_pick": m.get("pct_paths_with_any_challenging"),
        "peace_lily_paths_shown": m["appearances_overall"].get("peace-lily"),
        "crosscheck": m["crosscheck"],
        "per_type": {
            t: {
                "name": TNAME.get(t, t),
                "share_of_paths_pct": v["share_of_all_paths_pct"],
                "coverage_pct_5_1to4_0": [v["coverage"]["pct_ge5"], v["coverage"]["pct_from1to4"], v["coverage"]["pct_zero"]],
                "max_share_plant": v["max_share_plant"],
                "max_share_plant_on_choice_paths": v.get("choice_paths_max_share_plant"),
                "distinct_plants_shown": v["distinct_plants_shown"],
                "pct_paths_with_7_or_fewer_eligible": v.get("pct_paths_with_7_or_fewer_eligible"),
                "top5_by_frequency": v["top5_by_frequency"],
            } for t, v in m["per_type"].items()
        },
    }


COPY_REWRITES = [
    {"where": "quiz-spec product.hook (v3.1 json)", "old": "A fun 'which plant are you' personality result plus practical, easy-care indoor plant picks.",
     "new": "A fun 'which plant are you' personality result plus practical indoor plant picks, each labeled easy, moderate or challenging."},
    {"where": "quiz-spec product.audience (v3.1 json)", "old": "Plant-care beginners. Picks lean easy-care and forgiving. Challenging plants are never recommended at launch.",
     "new": "Anyone with an indoor spot, from zero-plant newcomers to propagation-jar people. Easy, moderate and challenging plants share one pool; every pick shows its care level."},
    {"where": "quiz-spec.v3.1.md line 3 (Product)", "old": "a fun \"which plant are you\" result plus practical, easy-care **indoor** plant picks for beginners.",
     "new": "a fun \"which plant are you\" result plus practical **indoor** plant picks, each labeled with its care level."},
    {"where": "scoring.launch_catalog_policy.challenging_plants", "old": "Never recommended. allowed_care_levels never includes challenging.",
     "new": "Recommended like any other plant when the room fits. Every pick carries a care_level label. Missing care_level = data error, not shown."},
    {"where": "scoring.launch_catalog_policy.easy_care_bias", "old": "Soft score adds EASY_BONUS (2) when care_level==='easy' so picks lean forgiving, without relaxing hard filters.",
     "new": "Removed. Replaced by care_fit: plants near the care appetite the user described (chore time + track record) score higher; no level is favored by default."},
    {"where": "wording.plain_words.care_level", "old": PLAIN_WORDS["care_level"], "new": "RETIRED (care level is no longer a filter, so it can never be a limiting constraint)."},
    {"where": "wording.unlock_tip_templates.care_level", "old": UNLOCK_TIP_TEMPLATES["care_level"]["plural"], "new": "RETIRED (no care filter left to unlock). Unlock tips are light, travel, space only."},
    {"where": "fallback wording.required_elements (unlock suggestions list)", "old": "grow light or brighter spot, more care time, self-watering pot, more space",
     "new": "grow light or brighter spot, self-watering pot, more space"},
    {"where": "example descriptions (ex_cat_cave_weekly, preview_cat_cave_stayhome)", "old": "easy-care only", "new": "low on chore time"},
    {"where": "q_experience a_exp_new (draft answer, never shipped)", "old": "Clean slate. This quiz is my first plant.", "new": "Clean slate. Zero plants, zero regrets."},
    {"where": "plant-schema.v2.json care_level.description + plant-schema.v2.md care_level row (schema owner: Quiz Designer; data: Curator)", "old": "Sourced difficulty. Launch matching never recommends challenging. Null is not allowed. / Launch never recommends challenging",
     "new": "care_level is required (easy / moderate / challenging); all three are recommendable and shown as a label; a missing value excludes the record from display."},
    {"where": "plantidote-docs/plant-picks-by-personality.md 'How picks work' (owner: SEO & Content Editor — flag only, not edited)", "old": "how much space and care time you have. Any plant that doesn't safely meet those must-haves is out.",
     "new": "Suggested: 'how much light and space you have, and whether pets, visiting kids or long trips are in the picture. Care time no longer rules a plant out; every pick shows its care level instead.'"},
]
COPY_AUDIT_CLEAN = [
    "All 42 answer labels and visual descriptions: no beginner assumption found (checked for beginner, first plant, newbie, novice, starter, easy-care, low-maintenance).",
    "All 8 type one-liners and character descriptions: none assume a beginner.",
    "Tough room! templates, eligible-count templates, check-back line and long-absence tip: none assume a beginner; kept verbatim.",
]

CURATOR_ASKS = [
    {"trait": "water_need=low AND pet_safety cats+dogs non_toxic AND human_safety non_toxic, space_class small or medium",
     "why": "The binding constraint. 52.7-77.1% of each type's paths have 7 or fewer eligible plants, so scoring has nothing to choose between; of the 146 hard-answer combos (out of 576) that give a short list, 132 are week-plus travel with pets or kids and the other 14 are cave light + shoebox. Adding challenging plants did not move coverage at all (they are mostly high-water).",
     "how_many": "8-10 (today: 6 — emerald ripple, red-edged peperomia, zebra haworthia, cushion aloe, burro's tail, cast iron)",
     "candidates_unverified": ["Gasteria spp.", "Haworthia cooperi", "Echeveria spp.", "Sempervivum (hens and chicks)", "Beaucarnea recurvata (ponytail palm)", "Peperomia prostrata (string of turtles)", "Hoya carnosa", "Rhipsalis spp."]},
    {"trait": "personality_tags 'flowering' (Bloom Chaser signature)", "why": "Only 1 plant carries it (Christmas cactus, high water). Bloom Chaser overlaps Plant Nerd at 0.908 weighted Jaccard on the current catalog.",
     "how_many": "5-6, at least 2 pet-safe and 1 low/medium water", "candidates_unverified": ["African violet (tag existing record)", "Peace lily (tag existing record)", "Phalaenopsis orchid", "Guzmania bromeliad", "Hoya carnosa", "Aeschynanthus (lipstick plant)", "Columnea (goldfish plant)"]},
    {"trait": "new tag 'collector' (unusual pattern, form or habit people ask about) + 'attention_lover' (Plant Nerd / Helicopter signature)",
     "why": "collector is on 0 plants and attention_lover on 1. These are the types that will use challenging plants.",
     "how_many": "5+ each; include sourced care_level 'challenging' records", "candidates_unverified": ["Goeppertia/Calathea spp.", "Adiantum (maidenhair fern)", "Fittonia", "Alocasia spp. (toxic)", "Dionaea (Venus flytrap)", "Senecio rowleyanus (string of pearls, toxic)"]},
    {"trait": "personality_tags 'trailing' (Cozy Homebody)", "why": "On 1 plant (burro's tail). Cozy's new signature tag.", "how_many": "5+",
     "candidates_unverified": ["Pothos, heartleaf philodendron, spider plant, Christmas cactus (tag existing records)", "Peperomia prostrata", "Plectranthus verticillatus (Swedish ivy)", "Hoya", "Rhipsalis"]},
    {"trait": "personality_tags 'sculptural' (Tiny Curator)", "why": "On 0 plants.", "how_many": "Tag 6-8 existing records",
     "candidates_unverified": ["Zebra haworthia, cushion aloe, pearl plant, aloe, snake plant, ZZ, jade, Chinese money plant (existing records)"]},
    {"trait": "personality_tags 'lush' (Jungle Romantic, Helicopter)", "why": "On 1 plant (lady palm).", "how_many": "Tag 5+ existing records",
     "candidates_unverified": ["Monstera, Boston fern, money tree, parlor palm, peace lily, fiddle-leaf fig (existing records)"]},
    {"trait": "care_level present and sourced on every record", "why": "v4 has no care gate; a missing care_level is a data error and the plant is silently excluded (listed in data_errors_excluded).", "how_many": "All records", "candidates_unverified": []},
    {"trait": "Review the tag-audit what-if overlay (v4-src/tag_audit_overlay.json, 22 records)", "why": "What-if run: original-six weighted overlap 0.555 -> 0.535, peace lily shown on 2,838 -> 5,655 paths. Unverified; tags are the Curator's call.", "how_many": "22 records", "candidates_unverified": []},
]

DECISIONS = [
    {"id": "D1", "question": "How many personality types?", "options": ["6 (no change)", "7 (+ Bloom Chaser)", "8 (+ Bloom Chaser + Plant Nerd)", "9+"],
     "recommendation": "8, with the two new types shipping when the catalog makes them distinct (readiness bar: weighted overlap with every other type <= 0.75; today Bloom Chaser vs Plant Nerd is 0.908). 9+ is not supported: trailing, flowering, lush and attention_lover each sit on 0-1 plants."},
    {"id": "D2", "question": "Add the 11th question, q_experience ('Your plant track record')?", "options": ["Add it (recommended)", "Skip it: Plant Nerd then comes only from chore-time answers and blurs into Helicopter Plant Parent"],
     "recommendation": "Add. It is a personality + care-appetite signal, not a gate."},
    {"id": "D3", "question": "What replaces the easy-care bonus (+2 for every easy plant)?",
     "options": ["Keep EASY_BONUS +2", "Drop it (no care term)", "care_fit from chore time + track record (recommended)"],
     "recommendation": "care_fit. With synthetic challenging plants included: low-chore users get challenging picks 1.86% of the time (vs 3.52% with the old bonus, 4.69% with none); every real catalog plant gets shown (old bonus and no-term both leave peacock plant at 0 paths); most distinct plants per type (30-36). Cost: overlap 0.586 vs 0.576 / 0.575."},
    {"id": "D4", "question": "Care tie-break (after score): easier-first (v3.1), closest-to-care-appetite, or none?", "options": ["easier-first", "closest-to-appetite (recommended)", "none"],
     "recommendation": "Closest-to-appetite. Easier-first quietly re-creates the beginner bias the one-pool decision removes."},
    {"id": "D5", "question": "Size tie-break: v3.1 smaller-height-first, or room-size-fit (closest space_class to the room answer, then height)?", "options": ["smaller-first (v3.1)", "room-size-fit (recommended)"],
     "recommendation": "Room-size-fit. Ties are common (9 plants tied at the top on a typical Low-Key path), and smaller-first is why 6-12 inch plants won everywhere. It is also what gets peace lily shown (0 -> 2,838 paths)."},
    {"id": "D6", "question": "Approve the care-label copy?", "options": ["As drafted", "Edit"],
     "recommendation": "As drafted: " + "; ".join(f"{v['badge']} {v['label']}: \"{v['copy']}\"" for v in CARE_LABELS.values())},
    {"id": "D7", "question": "Ask the Curator to review the tag-audit list and add the 'collector' tag?", "options": ["Yes (recommended)", "No"],
     "recommendation": "Yes. It is the cheapest variety win and needed for the two new types."},
]


def build():
    spec = {}
    spec["spec_version"] = "4.0.0-proposal"
    spec["status"] = "proposal — not approved; do not send to Quiz Site Engineer until Tien approves"
    spec["supersedes_when_approved"] = "3.1.0"
    spec["v3_1_files_kept_intact"] = True
    spec["owner"] = V31["owner"]
    spec["consumer"] = V31["consumer"]
    spec["product"] = dict(V31["product"],
                           hook=COPY_REWRITES[0]["new"], audience=COPY_REWRITES[1]["new"])
    ld = deepcopy(V31["locked_decisions"])
    ld["type_count"] = "8 proposed (6 locked names kept verbatim + 2 new)"
    ld["type_names"] = [t["name"] for t in T]
    ld["care_levels_in_pool"] = ["easy", "moderate", "challenging"]
    ld["care_level_label_required_on_every_pick"] = True
    spec["locked_decisions"] = ld
    spec["tien_direction_applied"] = [
        "More personality types and more variety in picks.",
        "No beginner-only restriction and no unlock gate: easy, moderate and challenging plants share one pool, matched on personality and room fit.",
        "Every pick shows its care level (required label + display copy). Labeling is enough; no cap on challenging picks.",
        "Missing care_level is a data error that excludes the plant from display, not a gate.",
        "Hard safety filters unchanged byte-for-byte; Tough room!, top 5 and deterministic tie-breaks kept.",
    ]
    spec["plant_data_source"] = {"path": "/workspace/plant-quiz-data/plants.json", "count": len(json.loads((Path(__file__).resolve().parent / "catalog_snapshot.json").read_text())),
                                 "edited": False, "challenging_records_today": 0,
                                 "synthetic_test_fixtures": "v4-src/fixtures_challenging.json (6 challenging + 1 missing-care; test-only, never shipped)"}
    enums = deepcopy(V31["enums"])
    enums["tag_vocabulary"] = TAG_VOCAB_V4
    enums["matching_tags"] = MATCHING_TAGS_V4
    enums["proposed_new_tags"] = {"collector": "Unusual pattern, form or growth habit people ask about. Needs plant-schema enum update + Curator tagging."}
    spec["enums"] = enums
    ui = deepcopy(V31["ui"])
    ui["all_questions_required_except"] = ["q_air"]
    ui["question_count"] = len(Q)
    ui["care_label_display"] = {"rule": "Every plant card shows picks[i].care_badge + care_label, with care_copy as the one-line explainer. Required, including on Tough room! lists.", "labels": CARE_LABELS,
                                "share_card": "Unchanged: up to 3 pick names, no plant photos. Care labels are optional on the share card (not required)."}
    spec["ui"] = ui
    spec["result_types"] = T
    spec["result_type_count_rationale"] = {
        "recommended": 8,
        "test": "Each type must be (1) a distinct vibe, (2) reachable, (3) given a distinct plant set.",
        "distinct_vibes": "Bloom Chaser splits flowering off Sun Worshipper (who keeps sun) and Helicopter Plant Parent; Plant Nerd is the expertise/project vibe that the one-pool decision makes real, separated from Helicopter (affection) by the new track-record question.",
        "reachable": {TNAME[t]: S["v4_challenging_excluded"]["per_type"][t]["share_of_all_paths_pct"] for t in TNAME},
        "distinct_plant_sets": "Original six: weighted overlap drops from 0.600 to %.3f (current catalog). The two new types are NOT distinct yet: Bloom Chaser vs Plant Nerd 0.908 today, 0.741 with the tag audit + challenging plants. That is why D1 ties their launch to catalog readiness." % wj6(S["v4_challenging_excluded"])[0],
        "why_not_more": "trailing, flowering, lush and attention_lover sit on 0-1 plants and sculptural/collector on 0; a 9th type would have no plants of its own.",
        "art": {TNAME[t["id"]]: ("NEW ART" if t["new_art_needed"] else "reuse") for t in T},
    }
    spec["questions"] = Q
    spec["question_changes"] = {
        "added": "q_experience (after q_time): 4 picture answers; personality weights + care-appetite step. Not a filter.",
        "q_time": "No longer a hard filter (allowed_care_levels removed). Sets profile.care_appetite and type weights.",
        "reweighted": {a["id"]: {"v3": a.get("v3_type_weights"), "v4": a["type_weights"]} for q in Q for a in q["answers"] if "v3_type_weights" in a},
        "unchanged": "Every hard-filter answer (light, travel, pets, kids, space) has byte-identical hard_constraints to v3.1 (tested). q_air stays optional with Skip.",
    }
    spec["scoring"] = {
        "step_0_combine_answers": "As v3.1 (v3-src/scorer.py::combine, imported). v4 then sets allowed_care_levels to all three levels (informational) and care_appetite = min(challenging, time_level + experience_step).",
        "care_appetite": {"by_time": CARE_APPETITE_BY_TIME, "experience_step": EXPERIENCE_APPETITE_STEP, "levels": ["easy", "moderate", "challenging"]},
        "step_1_result_type": V31["scoring"]["step_1_result_type"],
        "step_2_hard_filters": {
            "rule": "UNCHANGED byte-for-byte for indoor_only, light, travel (water_need), pets, kids, space: the v4 reference scorer calls the unmodified v3-src/scorer.py::fail_reasons (sha256 bb6dff54…2b83, asserted in tests). All still fail closed.",
            "filters": [f for f in V31["scoring"]["step_2_hard_filters"]["filters"] if f["id"] != "care_level"],
            "care_level": "REMOVED as a fit filter. Replaced by a data check 'care_data': care_level must be easy|moderate|challenging, else the plant is excluded and listed in data_errors_excluded. care_data is never a limiting constraint and never an unlock tip.",
        },
        "step_3_soft_score": {
            "formula": "score = SUM of the top ANSWER_TAG_CAP answer-tag weights among the plant's matching tags + TYPE_AFFINITY * |plant tags ∩ result type plant_tags| + humidity_adjust (unchanged) + care_fit",
            "ANSWER_TAG_CAP": ANSWER_TAG_CAP, "TYPE_AFFINITY": TYPE_AFFINITY,
            "care_fit_by_plant_minus_appetite": {str(k): v for k, v in CARE_FIT.items()},
            "removed": "EASY_BONUS (+2 for every easy plant)",
            "water_need": "Still not a soft-score input.",
        },
        "step_4_rank_and_tie_break": {
            "when_status_ok": ["score DESC", "care distance from care_appetite ASC", "space_class distance from the room answer ASC (shoebox=small, cozy=medium, loft=large)", "mature_size.height_in_max ASC (missing last)", "id ASC"],
            "when_tough_room": ["care distance from care_appetite ASC", "height_in_max ASC", "id ASC", "soft score ignored; every eligible plant is shown"],
            "deterministic": True,
        },
        "step_5_result_set": dict(V31["scoring"]["step_5_result_set"], diversity_rule=f"At most {MAX_PER_FAMILY} picks from one botanical family. If that leaves fewer than 5, fill from the remaining eligible plants in rank order (family_cap_relaxed=true). Never pads with ineligible plants."),
        "step_6_fallback": {"rule": "Tough room! unchanged (1-4 show exactly those plants + honest note; 0 shows type + character + tips + check-back line). Unlock tips: light, travel, space only.",
                            "check_back_line": CHECK_BACK_LINE, "long_absence_tip": LONG_ABSENCE_TIP_MESSAGE,
                            "unlock_tip_templates": {k: v for k, v in UNLOCK_TIP_TEMPLATES.items() if k != "care_level"},
                            "eligible_count_templates": ELIGIBLE_COUNT_TEMPLATES},
        "engineer_payload_additions": {
            "picks": "REQUIRED array, same order as plants: {id, care_level (easy|moderate|challenging), care_label, care_badge, care_copy}",
            "data_errors_excluded": "ids skipped for missing/invalid care_level (for logging, not shown to users)",
            "family_cap_relaxed": "boolean",
            "unchanged": "status, eligible_count, plants, top_plants, limiting_constraints (care_data never appears), unlock_hints, long_absence_tip",
        },
    }
    spec["peace_lily"] = {
        "v3_1": R["peace_lily_v3_1"],
        "why": "Mostly hard filters, correctly: it is toxic to pets and kids and high water, so it is excluded on 581,632 of 589,824 paths (98.6%). On the 8,192 paths where it is safe (never away, no pets, no kids, not shoebox) it loses on soft scoring: only 2 generic tags (low_maintenance, low_light_tolerant) and 36 inches tall, so smaller plants with the same or more tags win every tie (rank 8th or lower on all 8,192; 10th+ on 7,459).",
        "should_it_show": "Yes, on those safe paths, especially for Cozy Homebody and Bloom Chaser. v4 room-size-fit tie-break shows it on %d of 2,359,296 paths (current catalog); the tag-audit what-if (flowering, lush) raises that to %d." % (S["v4_challenging_excluded"]["appearances_overall"]["peace-lily"], S["v4_tag_audit_whatif"]["appearances_overall"]["peace-lily"]),
    }
    spec["results"] = {k: summary(k) for k in S}
    spec["copy_audit"] = {"rewrites": COPY_REWRITES, "checked_clean": COPY_AUDIT_CLEAN}
    spec["curator_asks"] = CURATOR_ASKS
    spec["decisions_for_tien"] = DECISIONS
    spec["validation"] = {
        "runners": ["python3 v4-src/validate_invariants_v4.py", "python3 v4-src/fallback_tests_v4.py", "python3 v4-src/run_all.py", "python3 v4-src/assemble_v4.py", "python3 v4-src/md_v4.py"],
        "v3_1_suites_still_pass": ["v3-src/fallback_tests.py (9 tests)", "v3-src/validate_invariants.py (8 tests, full 589,824-path enumeration)"],
    }
    return spec


if __name__ == "__main__":
    spec = build()
    (OUT / "quiz-spec.v4-proposal.json").write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n")
    print("wrote quiz-spec.v4-proposal.json", len(json.dumps(spec)))
