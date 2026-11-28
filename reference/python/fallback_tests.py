#!/usr/bin/env python3
"""Runnable fallback tests for quiz-spec v3.1. Does not edit plant data."""
from __future__ import annotations

import json
import sys
import unittest
from copy import deepcopy
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))

from constants import (  # noqa: E402
    CHECK_BACK_LINE, UNLOCK_FILTER_ORDER, UNLOCK_TIP_TEMPLATES,
    ELIGIBLE_COUNT_TEMPLATES, HUM_ORDER, render_unlock_tip, render_template,
    number_form, RESULT_SET_SIZE, CARE_ORDER,
)
from scorer import (  # noqa: E402
    run, combine, fail_reasons, soft_score, compute_unlock_hints,
)

QUESTIONS = json.loads((HERE / "questions.json").read_text())
TYPES = json.loads((HERE / "types.json").read_text())
FIXTURES = json.loads((HERE / "fixtures.json").read_text())
AMAP = {a["id"]: a for q in QUESTIONS for a in q["answers"]}
EMPTY_CATALOG = [p for p in FIXTURES if p["id"] != "fixture_a"]

PARTIAL_ANSWERS = [
    "a_light_cave", "a_time_none", "a_travel_weekly", "a_pets_zoo", "a_kids_yes",
    "a_place_desk", "a_space_shoebox", "a_air_skip", "a_love_curate", "a_wk_blanket",
]
EMPTY_ANSWERS = [
    "a_light_cave", "a_time_some", "a_travel_nomad", "a_pets_cat", "a_kids_visit",
    "a_place_desk", "a_space_shoebox", "a_air_normal", "a_love_curate", "a_wk_blanket",
]
PET_PATH = [
    "a_light_cave", "a_time_none", "a_travel_weekly", "a_pets_cat", "a_kids_no",
    "a_place_desk", "a_space_shoebox", "a_air_dry", "a_love_space", "a_wk_trip",
]
SUNNY = [
    "a_light_direct", "a_time_all", "a_travel_never", "a_pets_none", "a_kids_no",
    "a_place_sill", "a_space_loft", "a_air_normal", "a_love_smother", "a_wk_market",
]


def passes_hard(plant, answers, mode="production"):
    type_order = [t["id"] for t in TYPES]
    hc, *_ = combine([AMAP[i] for i in answers], type_order)
    reasons, _ = fail_reasons(plant, hc, mode)
    return reasons == []


def assert_inv_1_to_8(test, result, answers, catalog, mode="production"):
    type_order = [t["id"] for t in TYPES]
    hc, *_ = combine([AMAP[i] for i in answers], type_order)
    by_id = {p["id"]: p for p in catalog}
    for pid in result["plants"]:
        p = by_id[pid]
        reasons, _ = fail_reasons(p, hc, mode)
        test.assertEqual(reasons, [], f"{pid} failed hard filters: {reasons}")
        if hc["requires_non_toxic_cats"]:
            test.assertEqual(p["pet_safety"]["cats"], "non_toxic")
        if hc["requires_non_toxic_dogs"]:
            test.assertEqual(p["pet_safety"]["dogs"], "non_toxic")
        if hc["requires_non_toxic_humans"]:
            test.assertEqual(p["human_safety"]["humans"], "non_toxic")


class FallbackTests(unittest.TestCase):
    def test_partial_fixture_path(self):
        r = run(PARTIAL_ANSWERS, deepcopy(FIXTURES), "production", AMAP, TYPES)
        self.assertEqual(r["status"], "tough_room_partial")
        self.assertEqual(r["eligible_count"], 1)
        self.assertEqual(r["plants"], ["fixture_a"])
        self.assertEqual(r["plants"], r["top_plants"])
        self.assertEqual(len(r["plants"]), r["eligible_count"])
        assert_inv_1_to_8(self, r, PARTIAL_ANSWERS, FIXTURES)
        self.assertTrue(r["unlock_hints"], "partial results must fill unlock_hints")
        for h in r["unlock_hints"]:
            self.assertIn(h["filter"], UNLOCK_FILTER_ORDER)
            self.assertNotIn(h["filter"], {"pets", "kids", "indoor_only"})
            self.assertEqual(h["tip_plain_words"], render_unlock_tip(h["filter"], h["would_unlock"]))
            self.assertEqual(number_form(h["would_unlock"]) == "singular", h["would_unlock"] == 1)
        # This path unlocks 1 plant each for light, travel, and space; top 2 by order: light, travel.
        self.assertEqual([h["filter"] for h in r["unlock_hints"]], ["light", "travel"])
        self.assertEqual([h["would_unlock"] for h in r["unlock_hints"]], [1, 1])
        self.assertIn("1 plant that already meets", r["unlock_hints"][0]["tip_plain_words"])
        self.assertNotIn("plants that already meet", r["unlock_hints"][0]["tip_plain_words"])

    def test_empty_fixture_path(self):
        r = run(EMPTY_ANSWERS, deepcopy(EMPTY_CATALOG), "production", AMAP, TYPES)
        self.assertEqual(r["status"], "tough_room_empty")
        self.assertEqual(r["eligible_count"], 0)
        self.assertEqual(r["plants"], [])
        self.assertEqual(r["top_plants"], [])
        self.assertEqual(r["result_type"], "tiny_curator")
        # Type and character still exist for this result type.
        typ = next(t for t in TYPES if t["id"] == r["result_type"])
        self.assertIn("name", typ)
        self.assertTrue(typ.get("blurb") or typ.get("one_liner") or typ.get("description"))
        self.assertIn("character", typ)
        self.assertTrue(r["unlock_hints"])
        for h in r["unlock_hints"]:
            self.assertIn(h["filter"], UNLOCK_FILTER_ORDER)
            self.assertNotIn(h["filter"], {"pets", "kids", "indoor_only"})
            self.assertEqual(h["tip_plain_words"], render_unlock_tip(h["filter"], h["would_unlock"]))
        self.assertEqual([h["filter"] for h in r["unlock_hints"]], ["light", "travel"])
        self.assertEqual([h["would_unlock"] for h in r["unlock_hints"]], [1, 1])
        self.assertTrue(r["long_absence_tip"])
        self.assertIn("self-watering pot", r["long_absence_tip_message"])
        # Check-back line lives in the empty copy, not as a plant card.
        self.assertEqual(CHECK_BACK_LINE, "Check back — we're adding plants.")
        # Safety may appear in limiting_constraints, never as unlock hints.
        lim_ids = {c["id"] for c in r["limiting_constraints"]}
        self.assertTrue({"pets", "kids"} & lim_ids)
        hint_filters = {h["filter"] for h in r["unlock_hints"]}
        self.assertFalse(hint_filters & {"pets", "kids", "indoor_only"})

    def test_full_fixtures_same_answers_are_partial_not_empty(self):
        r = run(EMPTY_ANSWERS, deepcopy(FIXTURES), "production", AMAP, TYPES)
        self.assertEqual(r["status"], "tough_room_partial")
        self.assertEqual(r["top_plants"], ["fixture_a"])
        self.assertTrue(r["long_absence_tip"])
        self.assertTrue(r["unlock_hints"], "partial must also fill unlock_hints")

    def test_pet_owner_path_never_hints_safety(self):
        r = run(PET_PATH, deepcopy(FIXTURES), "production", AMAP, TYPES)
        for h in r["unlock_hints"]:
            self.assertNotIn(h["filter"], {"pets", "kids", "indoor_only"})
        for h in r["unlock_hints"]:
            tip = h["tip_plain_words"].lower()
            self.assertNotIn("ignore", tip)
            self.assertNotIn("re-answer", tip)
            self.assertNotIn("pet", tip)
            self.assertNotIn("kid", tip)

    def test_ok_status_has_no_unlock_hints(self):
        r = run(SUNNY, deepcopy(FIXTURES), "production", AMAP, TYPES)
        self.assertEqual(r["status"], "ok")
        self.assertGreaterEqual(r["eligible_count"], RESULT_SET_SIZE)
        self.assertEqual(r["unlock_hints"], [])
        self.assertEqual(len(r["plants"]), RESULT_SET_SIZE)

    def test_number_agreement_templates(self):
        self.assertEqual(number_form(1), "singular")
        self.assertEqual(number_form(0), "plural")
        self.assertEqual(number_form(2), "plural")
        s = render_unlock_tip("light", 1)
        p = render_unlock_tip("light", 8)
        self.assertEqual(
            s,
            "A grow light or a brighter spot would open up 1 plant that already meets your other must-haves.",
        )
        self.assertEqual(
            p,
            "A grow light or a brighter spot would open up 8 plants that already meet your other must-haves.",
        )
        for filt, forms in UNLOCK_TIP_TEMPLATES.items():
            one = render_unlock_tip(filt, 1)
            many = render_unlock_tip(filt, 4)
            self.assertIn("1 plant that already meets", one)
            self.assertIn("4 plants that already meet", many)
            self.assertNotIn("1 plants", one)
        pet_one = render_template(ELIGIBLE_COUNT_TEMPLATES["only_n_pet_friendly"], 1, eligible_count=1)
        pet_many = render_template(ELIGIBLE_COUNT_TEMPLATES["only_n_pet_friendly"], 3, eligible_count=3)
        self.assertEqual(
            pet_one,
            "Only 1 plant is safely pet-friendly for this home, and we're not going to pad the list.",
        )
        self.assertEqual(
            pet_many,
            "Only 3 plants are safely pet-friendly for this home, and we're not going to pad the list.",
        )

    def test_unknown_personality_tag_does_not_change_score(self):
        """collector is a v2.1 catalog tag. v3.1 matching ignores tags outside MATCHING_TAGS."""
        tags = {"low_maintenance": 3, "collector": 9, "not_a_real_tag": 4}
        rtype = TYPES[0]["id"]
        base = {
            "id": "tag_test",
            "personality_tags": ["low_maintenance"],
            "care_level": "moderate",
            "humidity": "average",
            "water_need": "low",
        }
        extra = {**base, "personality_tags": ["collector", "low_maintenance", "not_a_real_tag"]}
        self.assertEqual(
            soft_score(base, tags, rtype, "average", TYPES),
            soft_score(extra, tags, rtype, "average", TYPES),
        )
        # The result page passes catalog plants straight into the scorer.
        # An unknown tag must not change which plants come back.
        sunny = run(SUNNY, deepcopy(FIXTURES), "production", AMAP, TYPES)
        spiked = deepcopy(FIXTURES)
        for plant in spiked:
            plant["personality_tags"] = list(plant.get("personality_tags") or []) + ["collector", "not_a_real_tag"]
        self.assertEqual(run(SUNNY, spiked, "production", AMAP, TYPES), sunny)

    def test_humidity_adjust_is_air_not_water_and_asymmetric(self):
        # Build a tiny plant and a never-away doting / steamy-or-dry user.
        # Humidity: plant high vs user low → -2; plant low vs user high → 0; match → +1.
        # Water: a low-water plant must not be penalized for a never-away user.
        tags = {}
        rtype = TYPES[0]["id"]
        base = {
            "id": "hum_test",
            "personality_tags": [],
            "care_level": "moderate",  # no easy bonus
            "water_need": "low",
        }
        low_user = "low"
        high_user = "high"
        p_high = {**base, "humidity": "high"}
        p_low = {**base, "humidity": "low"}
        p_avg = {**base, "humidity": "average"}
        self.assertEqual(soft_score(p_high, tags, rtype, low_user, TYPES), -2)
        self.assertEqual(soft_score(p_low, tags, rtype, high_user, TYPES), 0)
        self.assertEqual(soft_score(p_low, tags, rtype, low_user, TYPES), 1)
        self.assertEqual(soft_score(p_avg, tags, rtype, low_user, TYPES), 0)
        # Changing only water_need must not change the score.
        wet = {**p_low, "water_need": "high"}
        self.assertEqual(
            soft_score(p_low, tags, rtype, high_user, TYPES),
            soft_score(wet, tags, rtype, high_user, TYPES),
        )

    def test_unlock_hints_counts_match_only_failing_filter(self):
        r = run(PARTIAL_ANSWERS, deepcopy(FIXTURES), "production", AMAP, TYPES)
        type_order = [t["id"] for t in TYPES]
        hc, *_ = combine([AMAP[i] for i in PARTIAL_ANSWERS], type_order)
        expected = compute_unlock_hints(FIXTURES, hc, "production")
        self.assertEqual(r["unlock_hints"], expected)
        for h in r["unlock_hints"]:
            n = sum(1 for raw in FIXTURES if fail_reasons(raw, hc, "production")[0] == [h["filter"]])
            self.assertEqual(h["would_unlock"], n)


class PropertyOnFixtures(unittest.TestCase):
    def test_every_combo_respects_hard_filters_and_counts(self):
        import itertools
        lists = [[a["id"] for a in q["answers"]] for q in QUESTIONS]
        type_order = [t["id"] for t in TYPES]
        for combo in itertools.product(*lists):
            r = run(combo, FIXTURES, "production", AMAP, TYPES)
            hc, *_ = combine([AMAP[i] for i in combo], type_order)
            eligible = [p for p in FIXTURES if fail_reasons(p, hc, "production")[0] == []]
            self.assertEqual(r["eligible_count"], len(eligible))
            self.assertEqual(len(r["plants"]), min(RESULT_SET_SIZE, r["eligible_count"]) if r["status"] == "ok" else r["eligible_count"])
            shown = set(r["plants"])
            allowed = {p["id"] for p in eligible}
            self.assertTrue(shown <= allowed)
            if r["eligible_count"] >= RESULT_SET_SIZE:
                self.assertEqual(r["status"], "ok")
                self.assertEqual(r["unlock_hints"], [])
            elif r["eligible_count"] >= 1:
                self.assertEqual(r["status"], "tough_room_partial")
                for h in r["unlock_hints"]:
                    self.assertIn(h["filter"], UNLOCK_FILTER_ORDER)
            else:
                self.assertEqual(r["status"], "tough_room_empty")
                self.assertEqual(r["plants"], [])
                for h in r["unlock_hints"]:
                    self.assertIn(h["filter"], UNLOCK_FILTER_ORDER)


if __name__ == "__main__":
    unittest.main(verbosity=2)
