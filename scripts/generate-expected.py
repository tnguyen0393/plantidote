#!/usr/bin/env python3
"""Regenerate tests/expected.json with reference/python/scorer.py (quiz spec v3.1).

Worked examples come from reference/quiz-spec.v3.1.json. ex_tough_room_empty
uses fixtures_empty_path.json (fixtures without fixture_a).
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "reference" / "python"))
from scorer import run  # noqa: E402

questions = json.loads((ROOT / "reference/python/questions.json").read_text())
types = json.loads((ROOT / "reference/python/types.json").read_text())
fixtures = json.loads((ROOT / "src/data/fixtures.json").read_text())
empty_path = json.loads((ROOT / "reference/python/fixtures_empty_path.json").read_text())
spec = json.loads((ROOT / "reference/quiz-spec.v3.1.json").read_text())
amap = {a["id"]: a for q in questions for a in q["answers"]}

WORKED = []
for example in spec["validation"]["worked_examples_fixtures"]:
    catalog = empty_path if example["id"] == "ex_tough_room_empty" else fixtures
    label = "fixtures_empty_path" if example["id"] == "ex_tough_room_empty" else "fixtures"
    WORKED.append((example["id"], example["answers"], catalog, label))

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
for cid, answers, catalog, label in WORKED:
    cases.append({
        "id": cid,
        "mode": "production",
        "plants": label,
        "answers": answers,
        "expected": run(answers, catalog, "production", amap, types),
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
