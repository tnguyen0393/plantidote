#!/usr/bin/env python3
"""Build v4-src/expected_v4.json — golden cases for Quiz Site Engineer.

Reads plants.json (never writes it). Signatures come from the diagnostic
all-8-active enumeration already stored in results/variety_report.json
(scenario v4_challenging_excluded), which matches force_all_live=True.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import scorer_v4 as s4  # noqa: E402
from activation import evaluate, signature_top5  # noqa: E402

V3 = Path(__file__).resolve().parents[1]
Q = json.loads((HERE / "questions.v4.json").read_text())
T = json.loads((HERE / "types.v4.json").read_text())
A = {a["id"]: a for q in Q for a in q["answers"]}
PLANTS = json.loads((Path(__file__).resolve().parent / "catalog_snapshot.json").read_text())
CH = json.loads((HERE / "fixtures_challenging.json").read_text())
FIX = json.loads((V3 / "fixtures.json").read_text())
EMPTY = json.loads((V3 / "fixtures_empty_path.json").read_text())
REPORT = json.loads((HERE / "results" / "variety_report.json").read_text())

CATALOGS = {
    "fixtures": FIX,
    "fixtures_empty_path": EMPTY,
    "plants": PLANTS,
    "plants_plus_synthetic_challenging": PLANTS + CH,
}

CASES = [
    {
        "id": "ex_tough_room_partial_nomad",
        "description": "Full fixtures; cave light, week-plus travel, cat, visiting kids, shoebox desk. Expects 1 plant (fixture_a) and unlock hints.",
        "answers": ["a_light_cave", "a_time_some", "a_exp_new", "a_travel_nomad", "a_pets_cat", "a_kids_visit", "a_place_desk", "a_space_shoebox", "a_air_normal", "a_love_curate", "a_wk_blanket"],
        "catalog": "fixtures",
    },
    {
        "id": "ex_tough_room_empty",
        "description": "Same answers on fixtures minus fixture_a. Empty state with type + hints + long-absence tip.",
        "answers": ["a_light_cave", "a_time_some", "a_exp_new", "a_travel_nomad", "a_pets_cat", "a_kids_visit", "a_place_desk", "a_space_shoebox", "a_air_normal", "a_love_curate", "a_wk_blanket"],
        "catalog": "fixtures_empty_path",
    },
    {
        "id": "ex_partial_tight",
        "description": "Cave, no chore time, weekly travel, zoo + kids, shoebox.",
        "answers": ["a_light_cave", "a_time_none", "a_exp_new", "a_travel_weekly", "a_pets_zoo", "a_kids_yes", "a_place_desk", "a_space_shoebox", "a_air_skip", "a_love_curate", "a_wk_blanket"],
        "catalog": "fixtures",
    },
    {
        "id": "ex_pet_path_no_safety_hints",
        "description": "Cat, cave, weekly travel, shoebox. Unlock hints must not mention pets or kids.",
        "answers": ["a_light_cave", "a_time_none", "a_exp_some", "a_travel_weekly", "a_pets_cat", "a_kids_no", "a_place_desk", "a_space_shoebox", "a_air_dry", "a_love_space", "a_wk_trip"],
        "catalog": "fixtures",
    },
    {
        "id": "ex_sunny_ok",
        "description": "Full sun, lots of time, stays home, no pets/kids, sill, loft. status=ok, 5 picks, no unlock hints, care labels present.",
        "answers": ["a_light_direct", "a_time_all", "a_exp_propagate", "a_travel_never", "a_pets_none", "a_kids_no", "a_place_sill", "a_space_loft", "a_air_normal", "a_love_smother", "a_wk_market"],
        "catalog": "fixtures",
    },
    {
        "id": "preview_tight_nomad_shoebox_pets_kids",
        "description": "Same tight path on the current 30-plant catalog: tough_room_partial with 3 plants.",
        "answers": ["a_light_cave", "a_time_some", "a_exp_new", "a_travel_nomad", "a_pets_cat", "a_kids_visit", "a_place_desk", "a_space_shoebox", "a_air_normal", "a_love_curate", "a_wk_blanket"],
        "catalog": "plants",
    },
    {
        "id": "ex_low_chore_challenging_labeled",
        "description": "Barely-waters-myself user on catalog + synthetic challenging plants. Challenging plants may appear and must be labeled. Missing-care fixture is excluded.",
        "answers": ["a_light_bright", "a_time_none", "a_exp_some", "a_travel_never", "a_pets_none", "a_kids_no", "a_place_hang", "a_space_cozy", "a_air_steamy", "a_love_space", "a_wk_jungle"],
        "catalog": "plants_plus_synthetic_challenging",
    },
    {
        "id": "activation_bloom_routed_to_sun",
        "description": "A path whose raw winner is Bloom Chaser. Production routes it to Sun Worshipper.",
        "answers": ["a_light_bright", "a_time_lots", "a_exp_some", "a_travel_never", "a_pets_cat", "a_kids_no", "a_place_sill", "a_space_cozy", "a_air_normal", "a_love_show", "a_wk_market"],
        "catalog": "plants",
    },
    {
        "id": "activation_bloom_diagnostic_unrouted",
        "description": "Same answers with force_all_live: result_type is Bloom Chaser. Diagnostic only, not launch behavior.",
        "answers": ["a_light_bright", "a_time_lots", "a_exp_some", "a_travel_never", "a_pets_cat", "a_kids_no", "a_place_sill", "a_space_cozy", "a_air_normal", "a_love_show", "a_wk_market"],
        "catalog": "plants",
        "cfg": {"force_all_live": True},
    },
    {
        "id": "activation_nerd_routed_to_helicopter",
        "description": "A path whose raw winner is Plant Nerd. Production routes it to Helicopter Plant Parent (doting_parent).",
        "answers": ["a_light_soft", "a_time_lots", "a_exp_propagate", "a_travel_never", "a_pets_none", "a_kids_no", "a_place_desk", "a_space_cozy", "a_air_skip", "a_love_space", "a_wk_trip"],
        "catalog": "plants",
    },
    {
        "id": "activation_nerd_diagnostic_unrouted",
        "description": "Same answers with force_all_live: result_type is Plant Nerd. Diagnostic only, not launch behavior.",
        "answers": ["a_light_soft", "a_time_lots", "a_exp_propagate", "a_travel_never", "a_pets_none", "a_kids_no", "a_place_desk", "a_space_cozy", "a_air_skip", "a_love_space", "a_wk_trip"],
        "catalog": "plants",
        "cfg": {"force_all_live": True},
    },
    {
        "id": "ex_cat_cave_weekly",
        "description": "Cat, cave light, weekly travel, shoebox, dry air, gives space, road-trip Saturday. Low chore time.",
        "answers": ["a_light_cave", "a_time_none", "a_exp_some", "a_travel_weekly", "a_pets_cat", "a_kids_no", "a_place_desk", "a_space_shoebox", "a_air_dry", "a_love_space", "a_wk_trip"],
        "catalog": "fixtures",
    },
    {
        "id": "ex_sunny_window_doting_production",
        "description": "Sunny window, lots of time, stays home, no pets/kids, on the current catalog.",
        "answers": ["a_light_direct", "a_time_all", "a_exp_propagate", "a_travel_never", "a_pets_none", "a_kids_no", "a_place_sill", "a_space_loft", "a_air_normal", "a_love_smother", "a_wk_market"],
        "catalog": "plants",
    },
]


def slim(r):
    return {
        "result_type": r["result_type"],
        "type_weights": r["type_weights"],
        "type_weights_raw": r["type_weights_raw"],
        "inactive_routes": r["inactive_routes"],
        "status": r["status"],
        "eligible_count": r["eligible_count"],
        "plants": r["plants"],
        "top_plants": r["top_plants"],
        "picks": r["picks"],
        "family_cap_relaxed": r["family_cap_relaxed"],
        "data_errors_excluded": r["data_errors_excluded"],
        "unlock_hints": r["unlock_hints"],
        "limiting_constraints": r["limiting_constraints"],
        "long_absence_tip": r["long_absence_tip"],
        "long_absence_tip_message": r["long_absence_tip_message"],
        "care_appetite": r["combined_hard_constraints"]["care_appetite"],
    }


def main():
    diag = REPORT["scenarios"]["v4_challenging_excluded"]
    signatures = {t: [x["id"] for x in v["top5_by_frequency"]] for t, v in diag["per_type"].items()}
    ev = evaluate(signatures)
    cases = []
    for spec in CASES:
        cfg = dict(s4.DEFAULT_CFG)
        if spec.get("cfg"):
            cfg.update(spec["cfg"])
        r = s4.run(spec["answers"], CATALOGS[spec["catalog"]], "production", A, T, cfg)
        cases.append({
            "id": spec["id"],
            "description": spec["description"],
            "answers": spec["answers"],
            "catalog": spec["catalog"],
            "cfg": {"force_all_live": bool(cfg.get("force_all_live"))},
            "expect": slim(r),
        })
    out = {
        "spec_version": "4.0.0",
        "purpose": "Golden expected results for Quiz Site Engineer to port as tests. Production matching uses result_types[].live (Bloom Chaser and Plant Nerd are inactive on the current catalog). force_all_live is diagnostic only.",
        "activation": {
            "rule": ev["rule"],
            "metric": ev["metric"],
            "threshold": ev["threshold"],
            "catalog": "plants.json (30 indoor records, 0 challenging)",
            "diagnostic_scenario": "v4_challenging_excluded in results/variety_report.json (all 8 types treated as active)",
            "signatures": signatures,
            "evaluation": ev["types"],
            "pairwise_jaccard": ev["pairwise_jaccard"],
            "launch_live_ids": [t["id"] for t in T if t["live"]],
            "currently_inactive": {
                tid: {
                    "fallback": ev["types"][tid]["fallback_while_inactive"],
                    "max_jaccard": ev["types"][tid]["max_jaccard"],
                    "meets_rule": ev["types"][tid]["meets_rule"],
                    "blocking_pairs": ev["types"][tid]["blocking_pairs"],
                }
                for tid in ev["types"]
            },
        },
        "care_labels": json.loads((HERE / "constants_v4.py").read_text()) if False else __import__("constants_v4", fromlist=["CARE_LABELS"]).CARE_LABELS,
        "cases": cases,
    }
    dest = HERE / "expected_v4.json"
    dest.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")
    print(f"wrote {dest} ({len(cases)} cases); bloom meets={ev['types']['bloom_chaser']['meets_rule']} nerd meets={ev['types']['plant_nerd']['meets_rule']}")


if __name__ == "__main__":
    main()
