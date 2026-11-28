#!/usr/bin/env python3
"""Validate INV-1..INV-18 against fixtures and the current plants.json (read-only)."""
from __future__ import annotations

import itertools
import json
import sys
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from constants import (  # noqa: E402
    MATCHING_TAGS, UNLOCK_FILTER_ORDER, RESULT_SET_SIZE, SHARE_CARD_PICK_NAMES,
    render_unlock_tip, number_form,
)
from scorer import run, combine, fail_reasons, soft_score  # noqa: E402

QUESTIONS = json.loads((HERE / "questions.json").read_text())
TYPES = json.loads((HERE / "types.json").read_text())
FIXTURES = json.loads((HERE / "fixtures.json").read_text())
AMAP = {a["id"]: a for q in QUESTIONS for a in q["answers"]}
PLANTS_PATH = HERE.parents[1] / "src" / "data" / "plants.json"
PLANTS = json.loads(PLANTS_PATH.read_text())


class SpecIntegrity(unittest.TestCase):
    def test_inv11_ids_and_tags(self):
        ids = [a["id"] for q in QUESTIONS for a in q["answers"]]
        self.assertEqual(len(ids), len(set(ids)))
        type_ids = {t["id"] for t in TYPES}
        for q in QUESTIONS:
            for a in q["answers"]:
                self.assertTrue(set(a["type_weights"]) <= type_ids, a["id"])
                self.assertTrue(set(a["tag_weights"]) <= set(MATCHING_TAGS), a["id"])
        for t in TYPES:
            self.assertTrue(set(t["plant_tags"]) <= set(MATCHING_TAGS), t["id"])
            self.assertIn("character", t)
            self.assertIn("blurb", t)
            self.assertIn("name", t)

    def test_inv13_no_zone_in_scoring_inputs(self):
        # USDA / overwintering are not on answers or used by the scorer.
        for q in QUESTIONS:
            blob = json.dumps(q)
            self.assertNotIn("usda", blob.lower())
            self.assertNotIn("overwinter", blob.lower())
            self.assertNotIn("hardiness", blob.lower())

    def test_inv17_share_card_rules_in_scoring(self):
        scoring = json.loads((HERE / "scoring.json").read_text())
        self.assertEqual(scoring["step_5_result_set"]["share_card_pick_names"], SHARE_CARD_PICK_NAMES)
        self.assertFalse(scoring["step_5_result_set"]["share_card_includes_plant_photos"])


def assert_result_invariants(test, answers, catalog, mode, r=None):
    r = r or run(answers, catalog, mode, AMAP, TYPES)
    type_order = [t["id"] for t in TYPES]
    hc, *_ = combine([AMAP[i] for i in answers], type_order)
    by_id = {p["id"]: p for p in catalog}
    eligible_ids = [p["id"] for p in catalog if fail_reasons(p, hc, mode)[0] == []]
    test.assertEqual(r["eligible_count"], len(eligible_ids))
    test.assertEqual(len(r["plants"]), min(RESULT_SET_SIZE, r["eligible_count"]) if r["status"] == "ok" else r["eligible_count"])
    test.assertEqual(r["plants"], r["top_plants"])
    if r["eligible_count"] >= RESULT_SET_SIZE:
        test.assertEqual(r["status"], "ok")
        test.assertEqual(r["unlock_hints"], [])
    elif r["eligible_count"] >= 1:
        test.assertEqual(r["status"], "tough_room_partial")
    else:
        test.assertEqual(r["status"], "tough_room_empty")
        test.assertEqual(r["plants"], [])

    for pid in r["plants"]:
        p = by_id[pid]
        reasons, _ = fail_reasons(p, hc, mode)
        test.assertEqual(reasons, [])
        if hc["requires_non_toxic_cats"]:
            test.assertEqual(p.get("pet_safety", {}).get("cats"), "non_toxic")
        if hc["requires_non_toxic_dogs"]:
            test.assertEqual(p.get("pet_safety", {}).get("dogs"), "non_toxic")
        if hc["requires_non_toxic_humans"]:
            test.assertEqual((p.get("human_safety") or {}).get("humans"), "non_toxic")
        lights = set(p.get("light") or [])
        test.assertTrue(lights & set(hc["provided_light"]))
        test.assertNotIn(p.get("care_level"), (None, "challenging"))
        test.assertIn(p.get("care_level"), hc["allowed_care_levels"])
        if mode == "production":
            test.assertIn(p.get("water_need"), hc["allowed_water_needs"])
        test.assertIn(p.get("indoor_outdoor"), {"indoor", "both"})
        # space
        from constants import SIZE
        test.assertLessEqual(SIZE.index(p["space_class"]), SIZE.index(hc["max_size"]))

    for h in r["unlock_hints"]:
        test.assertIn(h["filter"], UNLOCK_FILTER_ORDER)
        test.assertNotIn(h["filter"], {"pets", "kids", "indoor_only"})
        n = sum(1 for raw in catalog if fail_reasons(raw, hc, mode)[0] == [h["filter"]])
        test.assertEqual(h["would_unlock"], n)
        test.assertEqual(h["tip_plain_words"], render_unlock_tip(h["filter"], n))
        test.assertEqual(number_form(n) == "singular", n == 1)
        if n == 1:
            test.assertIn("plant that already meets", h["tip_plain_words"])
        else:
            test.assertIn("plants that already meet", h["tip_plain_words"])

    # limiting_constraints may include safety; unlock_hints must not
    for c in r["limiting_constraints"]:
        test.assertGreater(c["excluded_count"], 0)
        test.assertIn("plain_words", c)

    typ = next(t for t in TYPES if t["id"] == r["result_type"])
    test.assertTrue(typ["name"] and typ["blurb"] and typ["character"])
    return r


class FixtureInvariants(unittest.TestCase):
    def test_all_answer_combinations(self):
        lists = [[a["id"] for a in q["answers"]] for q in QUESTIONS]
        for combo in itertools.product(*lists):
            assert_result_invariants(self, combo, FIXTURES, "production")

    def test_worked_example_paths(self):
        cases = {
            "ex_cat_cave_weekly": ["a_light_cave", "a_time_none", "a_travel_weekly", "a_pets_cat", "a_kids_no", "a_place_desk", "a_space_shoebox", "a_air_dry", "a_love_space", "a_wk_trip"],
            "ex_sunny_window_doting": ["a_light_direct", "a_time_all", "a_travel_never", "a_pets_none", "a_kids_no", "a_place_sill", "a_space_loft", "a_air_normal", "a_love_smother", "a_wk_market"],
            "ex_jungle_bright_dog": ["a_light_bright", "a_time_lots", "a_travel_weekends", "a_pets_dog", "a_kids_no", "a_place_floor", "a_space_loft", "a_air_steamy", "a_love_show", "a_wk_jungle"],
            "ex_tough_room_partial": ["a_light_cave", "a_time_none", "a_travel_weekly", "a_pets_zoo", "a_kids_yes", "a_place_desk", "a_space_shoebox", "a_air_skip", "a_love_curate", "a_wk_blanket"],
            "ex_tough_room_partial_nomad": ["a_light_cave", "a_time_some", "a_travel_nomad", "a_pets_cat", "a_kids_visit", "a_place_desk", "a_space_shoebox", "a_air_normal", "a_love_curate", "a_wk_blanket"],
        }
        for eid, ans in cases.items():
            r = assert_result_invariants(self, ans, FIXTURES, "production")
            if eid == "ex_tough_room_partial":
                self.assertEqual(r["status"], "tough_room_partial")
                self.assertEqual(r["plants"], ["fixture_a"])
                self.assertTrue(r["unlock_hints"])
            if eid == "ex_tough_room_partial_nomad":
                self.assertEqual(r["status"], "tough_room_partial")
                self.assertEqual(r["plants"], ["fixture_a"])
                self.assertTrue(r["long_absence_tip"])

        empty_catalog = [p for p in FIXTURES if p["id"] != "fixture_a"]
        r = assert_result_invariants(
            self,
            cases["ex_tough_room_partial_nomad"],
            empty_catalog,
            "production",
        )
        self.assertEqual(r["status"], "tough_room_empty")
        self.assertEqual(r["plants"], [])
        self.assertTrue(r["unlock_hints"])


class ProductionCatalogInvariants(unittest.TestCase):
    """Hard-filter invariants on the current plants.json. File is not edited."""

    def test_challenging_plants_stay_out_of_results(self):
        """care_level challenging is never recommended. Spec v3.1 is unchanged."""
        ids = {"gloxinia", "babys-tears", "string-of-pearls"}
        found = {p["id"]: p for p in PLANTS if p["id"] in ids}
        self.assertEqual(set(found), ids)
        for plant in found.values():
            self.assertEqual(plant["care_level"], "challenging")
        permissive = [
            "a_light_direct", "a_time_all", "a_travel_never", "a_pets_none", "a_kids_no",
            "a_place_sill", "a_space_loft", "a_air_normal", "a_love_smother", "a_wk_market",
        ]
        result = run(permissive, PLANTS, "production", AMAP, TYPES)
        self.assertTrue(ids.isdisjoint(result["plants"]))
        self.assertTrue(ids.isdisjoint(result["top_plants"]))
        for plant in found.values():
            reasons, _ = fail_reasons(plant, result["combined_hard_constraints"], "production")
            self.assertIn("care_level", reasons)

    def test_sample_and_full_combos(self):
        self.assertEqual(len(PLANTS), 44)
        lists = [[a["id"] for a in q["answers"]] for q in QUESTIONS]
        # Full enumeration: eligibility + unlock-hint invariants. Soft-score
        # formula is unchanged, so ranking buckets are not re-derived here.
        zeros = 0
        for combo in itertools.product(*lists):
            r = assert_result_invariants(self, combo, PLANTS, "production")
            if r["status"] == "tough_room_empty":
                zeros += 1
        self.assertEqual(zeros, 0)


class SoftScoreContract(unittest.TestCase):
    def test_water_need_does_not_change_score(self):
        tags = {"low_maintenance": 3}
        rtype = "low_key_legend"
        p1 = {"id": "a", "personality_tags": ["low_maintenance"], "care_level": "easy", "humidity": "average", "water_need": "low"}
        p2 = dict(p1, water_need="high")
        self.assertEqual(soft_score(p1, tags, rtype, "average", TYPES), soft_score(p2, tags, rtype, "average", TYPES))

    def test_humidity_asymmetric(self):
        tags = {}
        rtype = "low_key_legend"
        base = {"id": "a", "personality_tags": [], "care_level": "moderate"}
        self.assertEqual(soft_score({**base, "humidity": "high"}, tags, rtype, "low", TYPES), -2)
        self.assertEqual(soft_score({**base, "humidity": "low"}, tags, rtype, "high", TYPES), 0)


if __name__ == "__main__":
    unittest.main(verbosity=2)
