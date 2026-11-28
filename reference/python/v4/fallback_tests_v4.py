#!/usr/bin/env python3
"""v3.1 fallback tests adapted to the v4 proposal (q_experience inserted after q_time).
Tough room! stays: honest count, no padding, type + character on empty, non-safety
unlock tips (light, travel, space; care is no longer a filter so it is no longer a tip),
number agreement. Adds care-label payload and missing-care data-error checks."""
from __future__ import annotations

import json
import sys
import unittest
from copy import deepcopy
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import scorer_v4 as s4  # noqa: E402
from constants_v4 import (  # noqa: E402
    CHECK_BACK_LINE, UNLOCK_TIP_TEMPLATES, ELIGIBLE_COUNT_TEMPLATES, CARE_LABELS,
    render_unlock_tip, render_template, number_form, RESULT_SET_SIZE,
)

V3 = Path(__file__).resolve().parents[1]
Q = json.loads((HERE / "questions.v4.json").read_text())
T = json.loads((HERE / "types.v4.json").read_text())
A = {a["id"]: a for q in Q for a in q["answers"]}
FIX = json.loads((V3 / "fixtures.json").read_text())
EMPTY = json.loads((V3 / "fixtures_empty_path.json").read_text())
PLANTS = json.loads((Path(__file__).resolve().parent / "catalog_snapshot.json").read_text())
CH = json.loads((HERE / "fixtures_challenging.json").read_text())

PARTIAL = ["a_light_cave", "a_time_none", "a_exp_new", "a_travel_weekly", "a_pets_zoo", "a_kids_yes",
           "a_place_desk", "a_space_shoebox", "a_air_skip", "a_love_curate", "a_wk_blanket"]
EMPTY_ANS = ["a_light_cave", "a_time_some", "a_exp_new", "a_travel_nomad", "a_pets_cat", "a_kids_visit",
             "a_place_desk", "a_space_shoebox", "a_air_normal", "a_love_curate", "a_wk_blanket"]
PET = ["a_light_cave", "a_time_none", "a_exp_some", "a_travel_weekly", "a_pets_cat", "a_kids_no",
       "a_place_desk", "a_space_shoebox", "a_air_dry", "a_love_space", "a_wk_trip"]
SUNNY = ["a_light_direct", "a_time_all", "a_exp_propagate", "a_travel_never", "a_pets_none", "a_kids_no",
         "a_place_sill", "a_space_loft", "a_air_normal", "a_love_smother", "a_wk_market"]
CHILL = ["a_light_bright", "a_time_none", "a_exp_some", "a_travel_never", "a_pets_none", "a_kids_no",
         "a_place_hang", "a_space_cozy", "a_air_steamy", "a_love_space", "a_wk_jungle"]


def run(ans, cat):
    return s4.run(ans, deepcopy(cat), "production", A, T)


class Fallback(unittest.TestCase):
    def test_partial_fixture_path(self):
        r = run(PARTIAL, FIX)
        self.assertEqual((r["status"], r["eligible_count"], r["plants"]), ("tough_room_partial", 1, ["fixture_a"]))
        self.assertEqual([(h["filter"], h["would_unlock"]) for h in r["unlock_hints"]], [("light", 1), ("travel", 1)])
        self.assertIn("1 plant that already meets", r["unlock_hints"][0]["tip_plain_words"])

    def test_empty_fixture_path(self):
        r = run(EMPTY_ANS, EMPTY)
        self.assertEqual((r["status"], r["eligible_count"], r["plants"], r["picks"]), ("tough_room_empty", 0, [], []))
        self.assertEqual(r["result_type"], "tiny_curator")
        typ = next(t for t in T if t["id"] == r["result_type"])
        self.assertTrue(typ["name"] and typ["blurb"] and typ["character"]["description"])
        self.assertEqual([(h["filter"], h["would_unlock"]) for h in r["unlock_hints"]], [("light", 1), ("travel", 1)])
        self.assertTrue(r["long_absence_tip"])
        self.assertEqual(CHECK_BACK_LINE, "Check back — we're adding plants.")
        self.assertTrue({"pets", "kids"} & {c["id"] for c in r["limiting_constraints"]})

    def test_same_answers_full_fixtures_partial(self):
        r = run(EMPTY_ANS, FIX)
        self.assertEqual((r["status"], r["plants"]), ("tough_room_partial", ["fixture_a"]))

    def test_production_tight_path(self):
        for cat in (PLANTS, PLANTS + CH):
            r = run(EMPTY_ANS, cat)
            self.assertEqual(r["status"], "tough_room_partial")
            self.assertEqual(r["plants"], ["emerald-ripple-peperomia", "haworthiopsis-attenuata", "red-edged-peperomia"])

    def test_pet_path_never_hints_safety_or_care(self):
        for cat in (FIX, PLANTS, PLANTS + CH):
            r = run(PET, cat)
            for h in r["unlock_hints"]:
                self.assertIn(h["filter"], {"light", "travel", "space"})
                tip = h["tip_plain_words"].lower()
                for bad in ("ignore", "re-answer", "pet", "kid", "care time"):
                    self.assertNotIn(bad, tip)

    def test_ok_has_no_hints_and_five_picks(self):
        r = run(SUNNY, FIX)
        self.assertEqual(r["status"], "ok")
        self.assertEqual(len(r["plants"]), RESULT_SET_SIZE)
        self.assertEqual(r["unlock_hints"], [])

    def test_number_agreement(self):
        self.assertEqual([number_form(n) for n in (0, 1, 2)], ["plural", "singular", "plural"])
        for f in UNLOCK_TIP_TEMPLATES:
            self.assertIn("1 plant that already meets", render_unlock_tip(f, 1))
            self.assertIn("4 plants that already meet", render_unlock_tip(f, 4))
        self.assertEqual(render_template(ELIGIBLE_COUNT_TEMPLATES["only_n_pet_friendly"], 1, eligible_count=1),
                         "Only 1 plant is safely pet-friendly for this home, and we're not going to pad the list.")


class CareLabels(unittest.TestCase):
    def test_every_pick_has_care_label(self):
        for ans in (PARTIAL, PET, SUNNY, CHILL):
            for cat in (FIX, PLANTS, PLANTS + CH):
                r = run(ans, cat)
                self.assertEqual([p["id"] for p in r["picks"]], r["plants"])
                for p in r["picks"]:
                    self.assertIn(p["care_level"], ("easy", "moderate", "challenging"))
                    self.assertEqual(p["care_label"], CARE_LABELS[p["care_level"]]["label"])
                    self.assertTrue(p["care_copy"])

    def test_challenging_can_reach_any_answer_but_is_labeled(self):
        r = run(CHILL, PLANTS + CH)  # "Chores? I barely water myself." — no gate, label only
        lv = {p["id"]: p["care_level"] for p in r["picks"]}
        self.assertIn("challenging", lv.values())
        self.assertEqual(r["picks"][0]["care_label"], "Challenging care")

    def test_missing_care_excluded_as_data_error(self):
        for ans in (SUNNY, CHILL, PET):
            r = run(ans, PLANTS + CH)
            self.assertNotIn("synthetic-missing-care", r["plants"])
            self.assertNotIn("care_data", [c["id"] for c in r["limiting_constraints"]])

    def test_care_fit_prefers_matching_level_on_ties(self):
        hc_easy = {"care_appetite": "easy"}
        hc_ch = {"care_appetite": "challenging"}
        base = {"id": "x", "personality_tags": [], "humidity": None}
        e = {**base, "care_level": "easy"}
        c = {**base, "care_level": "challenging"}
        rt = T[0]["id"]
        self.assertGreater(s4.soft_score(e, {}, rt, None, T, hc_easy), s4.soft_score(c, {}, rt, None, T, hc_easy))
        self.assertGreater(s4.soft_score(c, {}, rt, None, T, hc_ch), s4.soft_score(e, {}, rt, None, T, hc_ch))



class GoldenExpected(unittest.TestCase):
    def test_every_expected_case(self):
        expected = json.loads((HERE / "expected_v4.json").read_text())
        catalogs = {
            "fixtures": FIX,
            "fixtures_empty_path": EMPTY,
            "plants": PLANTS,
            "plants_plus_synthetic_challenging": PLANTS + CH,
        }
        for case in expected["cases"]:
            cfg = dict(s4.DEFAULT_CFG)
            cfg.update(case.get("cfg") or {})
            r = run(case["answers"], catalogs[case["catalog"]]) if False else s4.run(
                case["answers"], deepcopy(catalogs[case["catalog"]]), "production", A, T, cfg
            )
            exp = case["expect"]
            for key in ("result_type", "status", "eligible_count", "plants", "top_plants", "picks",
                        "type_weights", "type_weights_raw", "inactive_routes", "unlock_hints",
                        "data_errors_excluded", "long_absence_tip", "long_absence_tip_message"):
                self.assertEqual(r[key], exp[key], f"{case['id']}.{key}")
            self.assertEqual(r["combined_hard_constraints"]["care_appetite"], exp["care_appetite"], case["id"])


if __name__ == "__main__":
    unittest.main(verbosity=2)
