#!/usr/bin/env python3
"""Regenerate tests/expected.json with reference/python/scorer.py.

fixtures.json is a plant catalog, not a list of cases. The cases are the spec's
worked examples (run against that catalog) plus fail-closed edges.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "reference" / "python"))
from scorer import run  # noqa: E402

questions = json.loads((ROOT / "src/data/questions.json").read_text())
types = json.loads((ROOT / "src/data/types.json").read_text())
fixtures = json.loads((ROOT / "src/data/fixtures.json").read_text())
amap = {a["id"]: a for q in questions for a in q["answers"]}

WORKED = [
    ("ex_cat_cave_weekly", ["a_light_cave", "a_time_none", "a_travel_weekly", "a_pets_cat", "a_kids_no", "a_place_desk", "a_space_shoebox", "a_air_dry", "a_love_space", "a_wk_trip"]),
    ("ex_sunny_window_doting", ["a_light_direct", "a_time_all", "a_travel_never", "a_pets_none", "a_kids_no", "a_place_sill", "a_space_loft", "a_air_normal", "a_love_smother", "a_wk_market"]),
    ("ex_jungle_bright_dog", ["a_light_bright", "a_time_lots", "a_travel_weekends", "a_pets_dog", "a_kids_no", "a_place_floor", "a_space_loft", "a_air_steamy", "a_love_show", "a_wk_jungle"]),
    ("ex_tough_room_partial", ["a_light_cave", "a_time_none", "a_travel_weekly", "a_pets_zoo", "a_kids_yes", "a_place_desk", "a_space_shoebox", "a_air_skip", "a_love_curate", "a_wk_blanket"]),
    ("ex_tough_room_empty", ["a_light_cave", "a_time_some", "a_travel_nomad", "a_pets_cat", "a_kids_visit", "a_place_desk", "a_space_shoebox", "a_air_normal", "a_love_curate", "a_wk_blanket"]),
]

PERMISSIVE = ["a_light_direct", "a_time_all", "a_travel_never", "a_pets_none", "a_kids_no", "a_place_sill", "a_space_loft", "a_air_normal", "a_love_smother", "a_wk_market"]
CAVE = ["a_light_cave", "a_time_none", "a_travel_never", "a_pets_none", "a_kids_no", "a_place_desk", "a_space_shoebox", "a_air_skip", "a_love_curate", "a_wk_blanket"]


def plant(**over):
    base = {
        "id": "sample",
        "light": ["low", "medium", "bright_indirect", "partial_shade", "full_sun"],
        "care_level": "easy",
        "water_need": "low",
        "pet_safety": {"cats": "non_toxic", "dogs": "non_toxic"},
        "human_safety": {"humans": "non_toxic"},
        "indoor_outdoor": "indoor",
        "space_class": "small",
        "humidity": "average",
        "personality_tags": ["low_maintenance"],
        "mature_size": {"height_in_max": 12},
    }
    base.update(over)
    return base


cases = []
for cid, answers in WORKED:
    cases.append({
        "id": cid,
        "mode": "production",
        "plants": "fixtures",
        "answers": answers,
        "expected": run(answers, fixtures, "production", amap, types),
    })

edges = [
    ("missing_pet_safety_fails_closed", "production", PERMISSIVE, [plant(id="unsafe-pets", pet_safety=None)]),
    ("missing_water_need_fails_closed", "production", PERMISSIVE, [plant(id="no-water", water_need=None)]),
    ("missing_human_safety_with_kids", "production", ["a_light_direct", "a_time_all", "a_travel_never", "a_pets_none", "a_kids_yes", "a_place_sill", "a_space_loft", "a_air_normal", "a_love_smother", "a_wk_market"], [plant(id="no-human", human_safety=None)]),
    ("missing_human_safety_without_kids", "production", PERMISSIVE, [plant(id="no-human", human_safety=None)]),
    ("outdoor_excluded", "production", PERMISSIVE, [plant(id="outdoor", indoor_outdoor="outdoor")]),
    ("both_still_eligible", "production", PERMISSIVE, [plant(id="both", indoor_outdoor="both")]),
    ("challenging_excluded", "production", PERMISSIVE, [plant(id="hard", care_level="challenging")]),
    ("projected_missing_water_any_travel", "projected", PERMISSIVE, [plant(id="unmap", water_need=None)]),
    ("projected_missing_water_weekly", "projected", ["a_light_direct", "a_time_all", "a_travel_weekly", "a_pets_none", "a_kids_no", "a_place_sill", "a_space_loft", "a_air_normal", "a_love_smother", "a_wk_market"], [plant(id="unmap", water_need=None)]),
    ("empty_unlock_hints", "production", CAVE, [
        plant(id="only-light", light=["full_sun"]),
        plant(id="only-care", light=["low"], care_level="challenging"),
    ]),
    ("humidity_match_ranks_higher", "production", ["a_light_direct", "a_time_all", "a_travel_never", "a_pets_none", "a_kids_no", "a_place_sill", "a_space_loft", "a_air_dry", "a_love_space", "a_wk_trip"], [
        plant(id="dry", humidity="low", personality_tags=["low_maintenance"]),
        plant(id="wet", humidity="high", personality_tags=["low_maintenance"], mature_size={"height_in_max": 8}),
    ]),
]
for cid, mode, answers, plants in edges:
    cases.append({
        "id": cid,
        "mode": mode,
        "plants": plants,
        "answers": answers,
        "expected": run(answers, plants, mode, amap, types),
    })

out = ROOT / "tests" / "expected.json"
out.write_text(json.dumps({"cases": cases}, indent=2) + "\n")
print(f"wrote {out} ({len(cases)} cases)")
