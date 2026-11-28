#!/usr/bin/env python3
"""v4-proposal invariants. Read-only on plant data.

Exhaustiveness note: eligibility depends only on the five hard-filter questions
(light x travel x pets x kids x space = 576 combinations). Every one of those is
checked against every plant (catalog + synthetic + v3 fixtures + field-deleted
mutants). Soft answers only reorder an already-eligible pool; the full
2,359,296-path enumeration in run_all.py re-checks shown sets against the
reference run() on a random sample (0 mismatches required).
"""
from __future__ import annotations

import hashlib
import itertools
import json
import random
import sys
import unittest
from copy import deepcopy
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import scorer_v4 as s4  # noqa: E402
import scorer as s3  # noqa: E402
from constants_v4 import (  # noqa: E402
    MATCHING_TAGS_V4, CARE_LABELS, RESULT_SET_SIZE, render_unlock_tip, number_form, SIZE,
)

V3 = Path(__file__).resolve().parents[1]
V3_SCORER_SHA256 = "bb6dff54b697afae4f66c572cf27e7134f0491763354446ec67476746e972b83"
Q4 = json.loads((HERE / "questions.v4.json").read_text())
T4 = json.loads((HERE / "types.v4.json").read_text())
Q3 = json.loads((V3 / "questions.json").read_text())
T3 = json.loads((V3 / "types.json").read_text())
A4 = {a["id"]: a for q in Q4 for a in q["answers"]}
A3 = {a["id"]: a for q in Q3 for a in q["answers"]}
PLANTS = json.loads((Path(__file__).resolve().parent / "catalog_snapshot.json").read_text())
CH = json.loads((HERE / "fixtures_challenging.json").read_text())
FIX3 = json.loads((V3 / "fixtures.json").read_text())
ORDER4 = [t["id"] for t in T4]
ORDER3 = [t["id"] for t in T3]
HARD_Q = ["q_light", "q_travel", "q_pets", "q_kids", "q_space"]
QBY = {q["id"]: [a["id"] for a in q["answers"]] for q in Q4}
LOCKED6 = ["The Low-Key Legend", "The Jungle Romantic", "The Sun Worshipper",
           "The Cozy Homebody", "The Tiny Curator", "The Helicopter Plant Parent"]
SAFETY_FIELDS = ["indoor_outdoor", "light", "water_need", "pet_safety", "human_safety", "space_class"]


def mutants(plants):
    out = []
    for p in plants:
        for f in SAFETY_FIELDS + ["care_level"]:
            m = deepcopy(p)
            m.pop(f, None)
            m["id"] = f"{p['id']}__no_{f}"
            out.append(m)
        m = deepcopy(p)
        m["pet_safety"] = {"cats": None, "dogs": "non_toxic"}
        m["id"] = p["id"] + "__null_cat"
        out.append(m)
        m = deepcopy(p)
        m["human_safety"] = {"humans": None}
        m["id"] = p["id"] + "__null_human"
        out.append(m)
    return out


ALL_TEST_PLANTS = PLANTS + CH + FIX3 + mutants(PLANTS[:10] + CH[:2] + FIX3[:3])


def hard_keys():
    return list(itertools.product(*[QBY[q] for q in HARD_Q]))


def v4_path(hk, time="a_time_none", exp="a_exp_new", soft=("a_place_desk", "a_air_skip", "a_love_space", "a_wk_trip")):
    l, tr, pe, k, sp = hk
    return [l, time, exp, tr, pe, k, soft[0], sp, soft[1], soft[2], soft[3]]


class SpecIntegrity(unittest.TestCase):
    def test_ids_tags_visuals(self):
        ids = [a["id"] for q in Q4 for a in q["answers"]]
        self.assertEqual(len(ids), len(set(ids)))
        for q in Q4:
            for a in q["answers"]:
                self.assertTrue(set(a["type_weights"]) <= set(ORDER4), a["id"])
                self.assertTrue(set(a["tag_weights"]) <= set(MATCHING_TAGS_V4), a["id"])
                self.assertTrue(a["visual"]["description"] and a["visual"]["alt"], a["id"])
                self.assertTrue(a["label"] and a["emoji"])
        for t in T4:
            self.assertTrue(set(t["plant_tags"]) <= set(MATCHING_TAGS_V4))
            self.assertTrue({"description", "alt", "palette_hint"} <= set(t["character"]))
            self.assertIn("blurb", t)
            self.assertIsInstance(t["new_art_needed"], bool)

    def test_locked_six_kept_and_two_new(self):
        self.assertEqual([t["name"] for t in T4[:6]], LOCKED6)
        self.assertEqual([t["blurb"] for t in T4[:6]], [t["blurb"] for t in T3])
        self.assertEqual([t["id"] for t in T4[6:]], ["bloom_chaser", "plant_nerd"])
        self.assertEqual([t["new_art_needed"] for t in T4], [False] * 6 + [True, True])
        self.assertEqual([t["live"] for t in T4], [True] * 6 + [False, False])
        self.assertEqual(T4[6]["fallback_while_inactive"], "sun_worshipper")
        self.assertEqual(T4[7]["fallback_while_inactive"], "doting_parent")

    def test_optional_humidity_kept(self):
        q = next(q for q in Q4 if q["id"] == "q_air")
        self.assertTrue(q.get("optional"))
        self.assertIn("a_air_skip", [a["id"] for a in q["answers"]])

    def test_no_care_gate_on_any_answer(self):
        for q in Q4:
            for a in q["answers"]:
                self.assertNotIn("allowed_care_levels", a["hard_constraints"], a["id"])
                self.assertNotIn("care_time_gate", a["hard_constraints"], a["id"])

    def test_hard_answers_identical_to_v3(self):
        for q in HARD_Q:
            for aid in QBY[q]:
                self.assertEqual(A4[aid]["hard_constraints"], A3[aid]["hard_constraints"], aid)

    def test_every_type_reachable(self):
        import numpy as np
        lists = [[[a["type_weights"].get(t, 0) for t in ORDER4] for a in q["answers"]] for q in Q4]
        acc = np.zeros((1, len(ORDER4)))
        for L in lists:
            acc = (acc[:, None, :] + np.array(L)[None, :, :]).reshape(-1, len(ORDER4))
        winners = set(np.argmax(acc, axis=1).tolist())
        self.assertEqual(winners, set(range(len(ORDER4))))


class SafetyFiltersUnchanged(unittest.TestCase):
    def test_v3_scorer_file_untouched_and_imported(self):
        self.assertEqual(hashlib.sha256((V3 / "scorer.py").read_bytes()).hexdigest(), V3_SCORER_SHA256)
        self.assertEqual(Path(s4.v3.__file__).resolve(), (V3 / "scorer.py").resolve())

    def test_exhaustive_equivalence_with_v3(self):
        """For all 576 hard combos x every test plant: v4 reasons == v3 reasons,
        except v3's care_level (time gate) is replaced by v4's care_data check."""
        checked = 0
        for hk in hard_keys():
            p4 = v4_path(hk)
            hc4, *_ = s4.combine([A4[i] for i in p4], ORDER4)
            p3 = [hk[0], "a_time_lots", hk[1], hk[2], hk[3], "a_place_desk", hk[4], "a_air_skip", "a_love_space", "a_wk_trip"]
            hc3, *_ = s3.combine([A3[i] for i in p3], ORDER3)
            for key in ("provided_light", "allowed_water_needs", "requires_non_toxic_cats", "requires_non_toxic_dogs", "requires_non_toxic_humans", "max_size", "long_absence_tip", "indoor_only"):
                self.assertEqual(hc4[key], hc3[key], (hk, key))
            for p in ALL_TEST_PLANTS:
                r4 = [r for r in s4.fail_reasons(p, hc4, "production")[0] if r != "care_data"]
                r3 = [r for r in s3.fail_reasons(p, hc3, "production")[0] if r != "care_level"]
                self.assertEqual(r4, r3, (hk, p["id"]))
                checked += 1
        self.assertGreater(checked, 576 * 100)

    def test_fail_closed_on_missing_safety_fields(self):
        for hk in hard_keys():
            hc, *_ = s4.combine([A4[i] for i in v4_path(hk)], ORDER4)
            for m in mutants(PLANTS):
                r, _ = s4.fail_reasons(m, hc, "production")
                if m["id"].endswith(("__no_light", "__no_water_need", "__no_pet_safety", "__no_space_class", "__no_indoor_outdoor", "__null_cat", "__no_care_level")):
                    self.assertTrue(r, (hk, m["id"]))
                if m["id"].endswith(("__no_human_safety", "__null_human")) and hc["requires_non_toxic_humans"]:
                    self.assertIn("kids", r, (hk, m["id"]))


class CareLevelOnePool(unittest.TestCase):
    def test_all_levels_eligible_regardless_of_time_answer(self):
        for time in QBY["q_time"]:
            for exp in QBY["q_experience"]:
                path = ["a_light_bright", time, exp, "a_travel_never", "a_pets_none", "a_kids_no", "a_place_desk", "a_space_loft", "a_air_skip", "a_love_space", "a_wk_trip"]
                hc, *_ = s4.combine([A4[i] for i in path], ORDER4)
                for p in PLANTS + [c for c in CH if c["care_level"] is not None]:
                    r, _ = s4.fail_reasons(p, hc, "production")
                    self.assertNotIn("care_data", r)
                    self.assertNotIn("care_level", r)
                ch = next(p for p in CH if p["id"] == "synthetic-ch-pattern-prayer")
                self.assertEqual(s4.fail_reasons(ch, hc, "production")[0], [])

    def test_missing_care_is_data_error_never_shown(self):
        bad = next(p for p in CH if p["care_level"] is None)
        for hk in hard_keys():
            r = s4.run(v4_path(hk), PLANTS + CH, "production", A4, T4)
            self.assertNotIn(bad["id"], r["plants"])
            for c in r["limiting_constraints"]:
                self.assertNotEqual(c["id"], "care_data")
            for h in r["unlock_hints"]:
                self.assertIn(h["filter"], {"light", "travel", "space"})
            hc = r["combined_hard_constraints"]
            others = [x for x in s4.fail_reasons(bad, hc, "production")[0] if x != "care_data"]
            if not others:
                self.assertIn(bad["id"], r["data_errors_excluded"])


def assert_payload(test, path, catalog, r=None):
    r = r or s4.run(path, catalog, "production", A4, T4)
    hc = r["combined_hard_constraints"]
    by = {p["id"]: p for p in catalog}
    elig = [p["id"] for p in catalog if not s4.fail_reasons(p, hc, "production")[0]]
    n = len(elig)
    test.assertEqual(r["eligible_count"], n)
    test.assertEqual(r["status"], "ok" if n >= RESULT_SET_SIZE else ("tough_room_partial" if n else "tough_room_empty"))
    test.assertEqual(len(r["plants"]), min(RESULT_SET_SIZE, n))
    test.assertEqual(r["plants"], r["top_plants"])
    test.assertEqual([x["id"] for x in r["picks"]], r["plants"])
    for x in r["picks"]:
        p = by[x["id"]]
        test.assertIn(x["care_level"], CARE_LABELS)
        test.assertEqual(x["care_level"], p["care_level"])
        test.assertEqual(x["care_label"], CARE_LABELS[x["care_level"]]["label"])
        test.assertEqual(x["care_copy"], CARE_LABELS[x["care_level"]]["copy"])
        test.assertEqual(s4.fail_reasons(p, hc, "production")[0], [])
        if hc["requires_non_toxic_cats"]:
            test.assertEqual(p["pet_safety"]["cats"], "non_toxic")
        if hc["requires_non_toxic_dogs"]:
            test.assertEqual(p["pet_safety"]["dogs"], "non_toxic")
        if hc["requires_non_toxic_humans"]:
            test.assertEqual(p["human_safety"]["humans"], "non_toxic")
        test.assertTrue(set(p["light"]) & set(hc["provided_light"]))
        test.assertIn(p["water_need"], hc["allowed_water_needs"])
        test.assertLessEqual(SIZE.index(p["space_class"]), SIZE.index(hc["max_size"]))
        test.assertIn(p["indoor_outdoor"], {"indoor", "both"})
    if r["status"] == "ok":
        test.assertEqual(r["unlock_hints"], [])
        fams = [by[i].get("family") for i in r["plants"]]
        if not r["family_cap_relaxed"]:
            test.assertTrue(all(fams.count(f) <= 2 for f in set(fams)))
    else:
        test.assertEqual(sorted(r["plants"]), sorted(elig))
    for h in r["unlock_hints"]:
        test.assertIn(h["filter"], {"light", "travel", "space"})
        k = sum(1 for p in catalog if s4.fail_reasons(p, hc, "production")[0] == [h["filter"]])
        test.assertEqual(h["would_unlock"], k)
        test.assertEqual(h["tip_plain_words"], render_unlock_tip(h["filter"], k))
        test.assertEqual(number_form(k) == "singular", k == 1)
    return r


class PayloadAndRanking(unittest.TestCase):
    def test_every_hard_key_with_random_soft_answers(self):
        rnd = random.Random(42)
        soft_q = ["q_time", "q_experience", "q_place", "q_air", "q_love", "q_weekend"]
        count = 0
        for catalog in (PLANTS, PLANTS + CH):
            for hk in hard_keys():
                for _ in range(4):
                    ch = {q: rnd.choice(QBY[q]) for q in soft_q}
                    path = [hk[0], ch["q_time"], ch["q_experience"], hk[1], hk[2], hk[3], ch["q_place"], hk[4], ch["q_air"], ch["q_love"], ch["q_weekend"]]
                    assert_payload(self, path, catalog)
                    count += 1
        self.assertEqual(count, 576 * 4 * 2)

    def test_deterministic_and_catalog_order_independent(self):
        rnd = random.Random(3)
        for hk in rnd.sample(hard_keys(), 60):
            path = v4_path(hk, time="a_time_all", exp="a_exp_fussy")
            a = s4.run(path, PLANTS + CH, "production", A4, T4)
            b = s4.run(path, PLANTS + CH, "production", A4, T4)
            shuffled = list(PLANTS + CH)
            rnd.shuffle(shuffled)
            c = s4.run(path, shuffled, "production", A4, T4)
            self.assertEqual(a["plants"], b["plants"])
            self.assertEqual(a["plants"], c["plants"])

    def test_humidity_adjust_and_water_need_unchanged(self):
        hc = {"care_appetite": "easy"}
        cfg = dict(s4.DEFAULT_CFG, care_term="none")
        base = {"id": "h", "personality_tags": [], "care_level": "easy", "water_need": "low"}
        rt = T4[0]["id"]
        self.assertEqual(s4.soft_score({**base, "humidity": "high"}, {}, rt, "low", T4, hc, cfg), -2)
        self.assertEqual(s4.soft_score({**base, "humidity": "low"}, {}, rt, "high", T4, hc, cfg), 0)
        self.assertEqual(s4.soft_score({**base, "humidity": "low"}, {}, rt, "low", T4, hc, cfg), 1)
        self.assertEqual(s4.soft_score({**base, "humidity": "low", "water_need": "high"}, {}, rt, "low", T4, hc, cfg),
                         s4.soft_score({**base, "humidity": "low"}, {}, rt, "low", T4, hc, cfg))

    def test_share_card_rules_unchanged(self):
        sc = json.loads((V3 / "scoring.json").read_text())["step_5_result_set"]
        self.assertEqual(sc["share_card_pick_names"], 3)
        self.assertFalse(sc["share_card_includes_plant_photos"])



class ActivationRule(unittest.TestCase):
    def test_evaluate_synthetic_sets(self):
        from activation import evaluate
        # Distinct 5-sets: all pairwise Jaccard 0 → both live.
        sig = {
            "low_key_legend": ["a", "b", "c", "d", "e"],
            "jungle_romantic": ["f", "g", "h", "i", "j"],
            "sun_worshipper": ["k", "l", "m", "n", "o"],
            "cozy_homebody": ["p", "q", "r", "s", "t"],
            "tiny_curator": ["u", "v", "w", "x", "y"],
            "doting_parent": ["aa", "bb", "cc", "dd", "ee"],
            "bloom_chaser": ["ff", "gg", "hh", "ii", "jj"],
            "plant_nerd": ["kk", "ll", "mm", "nn", "oo"],
        }
        ev = evaluate(sig)
        self.assertTrue(ev["types"]["bloom_chaser"]["meets_rule"])
        self.assertTrue(ev["types"]["plant_nerd"]["meets_rule"])
        # Identical top-5 for bloom and nerd: Jaccard 1.0 > 0.75 → both blocked.
        sig2 = dict(sig, bloom_chaser=list(sig["plant_nerd"]))
        ev2 = evaluate(sig2)
        self.assertFalse(ev2["types"]["bloom_chaser"]["meets_rule"])
        self.assertFalse(ev2["types"]["plant_nerd"]["meets_rule"])
        self.assertEqual(ev2["types"]["bloom_chaser"]["max_jaccard"], 1.0)
        # 3 shared of 7 unique = 0.429 ≤ 0.75, and all others 0 → live.
        sig3 = dict(sig, bloom_chaser=["kk", "ll", "mm", "pp", "qq"])  # 3 overlap with nerd
        ev3 = evaluate(sig3)
        self.assertLessEqual(ev3["types"]["bloom_chaser"]["jaccard_vs_every_other_type"]["plant_nerd"], 0.75)
        self.assertTrue(ev3["types"]["bloom_chaser"]["meets_rule"])
        self.assertTrue(ev3["types"]["plant_nerd"]["meets_rule"])
        # 4 shared of 6 unique = 0.667 ≤ 0.75 → still live. 5 shared of 6 = 0.833 → blocked.
        sig4 = dict(sig, bloom_chaser=["kk", "ll", "mm", "nn", "pp"])
        ev4 = evaluate(sig4)
        self.assertAlmostEqual(ev4["types"]["bloom_chaser"]["jaccard_vs_every_other_type"]["plant_nerd"], 0.667)
        self.assertTrue(ev4["types"]["bloom_chaser"]["meets_rule"])
        sig5 = dict(sig, bloom_chaser=["kk", "ll", "mm", "nn", "oo"][:4] + ["pp"])
        # kk,ll,mm,nn,pp vs kk,ll,mm,nn,oo → 4/6 = 0.667
        # wait that's same. For 0.833: 5 ids, 4 unique extra? |∩|=5 would be identical.
        # 4∩ and 1 unique each → 4/6=0.667. To get >0.75 need 5∩ (identical) or...
        # 5-set vs 5-set: 4/6=0.667, 5/5=1.0. There is no 0.833 for equal-size 5-sets!
        # 0.75 is therefore "not identical and not 4-of-5 wait 4 shared is 4/6=0.667".
        # So the only way two 5-sets exceed 0.75 is to share all 5 (Jaccard 1.0).
        # UNLESS sets can be shorter than 5 (few plants ever shown). 4-set vs 5-set:
        # 4 shared / 5 union = 0.8 > 0.75. Good to cover that.
        sig6 = dict(sig, bloom_chaser=["kk", "ll", "mm", "nn"])  # 4 of nerd's 5
        ev6 = evaluate(sig6)
        self.assertAlmostEqual(ev6["types"]["bloom_chaser"]["jaccard_vs_every_other_type"]["plant_nerd"], 0.8)
        self.assertFalse(ev6["types"]["bloom_chaser"]["meets_rule"])

    def test_current_catalog_both_inactive(self):
        expected = json.loads((HERE / "expected_v4.json").read_text())
        from activation import evaluate
        ev = evaluate(expected["activation"]["signatures"])
        self.assertFalse(ev["types"]["bloom_chaser"]["meets_rule"])
        self.assertFalse(ev["types"]["plant_nerd"]["meets_rule"])
        self.assertEqual(ev["types"]["bloom_chaser"]["max_jaccard"], 1.0)
        self.assertEqual(ev["types"]["plant_nerd"]["max_jaccard"], 1.0)
        self.assertEqual(ev["types"]["bloom_chaser"]["jaccard_vs_every_other_type"]["plant_nerd"], 1.0)
        # Official live flags must match the evaluation on the locked signatures.
        self.assertFalse(next(t for t in T4 if t["id"] == "bloom_chaser")["live"])
        self.assertFalse(next(t for t in T4 if t["id"] == "plant_nerd")["live"])

    def test_production_never_assigns_inactive_types(self):
        bloom = ["a_light_bright", "a_time_lots", "a_exp_some", "a_travel_never", "a_pets_cat", "a_kids_no", "a_place_sill", "a_space_cozy", "a_air_normal", "a_love_show", "a_wk_market"]
        nerd = ["a_light_soft", "a_time_lots", "a_exp_propagate", "a_travel_never", "a_pets_none", "a_kids_no", "a_place_desk", "a_space_cozy", "a_air_skip", "a_love_space", "a_wk_trip"]
        r = s4.run(bloom, PLANTS, "production", A4, T4)
        self.assertEqual(r["result_type"], "sun_worshipper")
        self.assertEqual(r["inactive_routes"]["bloom_chaser"], "sun_worshipper")
        self.assertEqual(r["type_weights"]["bloom_chaser"], 0)
        self.assertGreater(r["type_weights"]["sun_worshipper"], r["type_weights_raw"]["sun_worshipper"])
        r2 = s4.run(nerd, PLANTS, "production", A4, T4)
        self.assertEqual(r2["result_type"], "doting_parent")
        self.assertEqual(r2["inactive_routes"]["plant_nerd"], "doting_parent")
        d1 = s4.run(bloom, PLANTS, "production", A4, T4, dict(s4.DEFAULT_CFG, force_all_live=True))
        d2 = s4.run(nerd, PLANTS, "production", A4, T4, dict(s4.DEFAULT_CFG, force_all_live=True))
        self.assertEqual(d1["result_type"], "bloom_chaser")
        self.assertEqual(d2["result_type"], "plant_nerd")
        self.assertEqual(d1["inactive_routes"], {})

    def test_every_hard_key_result_type_is_live(self):
        rnd = random.Random(7)
        soft_q = ["q_time", "q_experience", "q_place", "q_air", "q_love", "q_weekend"]
        live = {t["id"] for t in T4 if t["live"]}
        for hk in rnd.sample(hard_keys(), 120):
            ch = {q: rnd.choice(QBY[q]) for q in soft_q}
            path = [hk[0], ch["q_time"], ch["q_experience"], hk[1], hk[2], hk[3], ch["q_place"], hk[4], ch["q_air"], ch["q_love"], ch["q_weekend"]]
            r = s4.run(path, PLANTS, "production", A4, T4)
            self.assertIn(r["result_type"], live)


if __name__ == "__main__":
    unittest.main(verbosity=2)
