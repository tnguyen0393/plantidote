#!/usr/bin/env python3
"""Run every scenario for the v4 proposal and write results/variety_report.json.
Reads plants.json; never writes it."""
import json
import sys
import time
from copy import deepcopy
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import enumerate_v4 as e  # noqa: E402
import scorer_v4 as s4  # noqa: E402
import scorer as s3  # noqa: E402

PLANTS = json.loads((Path(__file__).resolve().parent / "catalog_snapshot.json").read_text())
CH = json.loads((HERE / "fixtures_challenging.json").read_text())
OV = json.loads((HERE / "tag_audit_overlay.json").read_text())["add_personality_tags"]


def overlay(P):
    P = deepcopy(P)
    for p in P:
        for t in OV.get(p["id"], []):
            if t not in p["personality_tags"]:
                p["personality_tags"].append(t)
    return P


def cfg(**kw):
    c = dict(s4.DEFAULT_CFG)
    c.update(kw)
    return c


SCENARIOS = [
    ("baseline_v3_1", "v3", PLANTS, None, "v3.1 live scorer, 6 types, 10 questions, current 30-plant catalog"),
    ("v4_challenging_excluded", "v4", PLANTS, cfg(), "v4 proposal, current catalog (it has 0 challenging plants)"),
    ("v4_challenging_included", "v4", PLANTS + CH, cfg(), "v4 proposal, catalog + 6 synthetic challenging fixtures + 1 missing-care fixture"),
    ("v4_tag_audit_whatif", "v4", overlay(PLANTS), cfg(), "v4 proposal + unverified tag-audit overlay (what-if only)"),
    ("v4_tag_audit_whatif_challenging_included", "v4", overlay(PLANTS) + CH, cfg(), "what-if overlay + synthetic challenging"),
    ("ablation_ch_included_easy_bonus_easier_first", "v4", PLANTS + CH, cfg(care_term="easy_bonus", tie_break="easier_first"), "keep v3 EASY_BONUS +2 and easier-care-first tie-break"),
    ("ablation_ch_included_no_care_term", "v4", PLANTS + CH, cfg(care_term="none", tie_break="none"), "drop both: no care term, no care tie-break"),
    ("ablation_v4_height_asc_tiebreak", "v4", PLANTS, cfg(size_tie_break="height_asc"), "v4 proposal but v3 smaller-height-first tie-break"),
    ("ablation_v4_v3_scoring", "v4", PLANTS, cfg(care_term="easy_bonus", tie_break="easier_first", type_affinity=2, answer_tag_cap=0, max_per_family=None, size_tie_break="height_asc"), "v4 types/questions with v3.1 soft score and tie-breaks"),
]


def peace_lily_analysis():
    Q = json.loads((e.V3 / "questions.json").read_text())
    T = json.loads((e.V3 / "types.json").read_text())
    A = {a["id"]: a for q in Q for a in q["answers"]}
    order = [t["id"] for t in T]
    pl = next(p for p in PLANTS if p["id"] == "peace-lily")
    from collections import Counter
    reasons = Counter()
    eligible_paths = 0
    outranked_by = Counter()
    import itertools
    for path in itertools.product(*[[a["id"] for a in q["answers"]] for q in Q]):
        hc, tw, tags, hum, rtype = s3.combine([A[i] for i in path], order)
        r, _ = s3.fail_reasons(pl, hc, "production")
        if r:
            reasons[tuple(r)] += 1
            continue
        eligible_paths += 1
        pool = [p for p in PLANTS if not s3.fail_reasons(p, hc, "production")[0]]
        def k(p):
            hmax = (p.get("mature_size") or {}).get("height_in_max") or 10**9
            return (-s3.soft_score(p, tags, rtype, hum, T), s3.CARE_ORDER.get(p["care_level"], 99), hmax, p["id"])
        ranked = sorted(pool, key=k)
        pos = [p["id"] for p in ranked].index("peace-lily")
        outranked_by[min(pos, 10)] += 1
    return {
        "paths_total": 589824,
        "paths_where_hard_filters_exclude_it": sum(reasons.values()),
        "exclusion_reason_sets_top": [{"reasons": list(k), "paths": v} for k, v in reasons.most_common(6)],
        "paths_where_it_is_eligible": eligible_paths,
        "rank_position_when_eligible (0=first; 10 means >=10)": {str(k): v for k, v in sorted(outranked_by.items())},
        "plant": {"care_level": pl["care_level"], "water_need": pl["water_need"], "pets": pl["pet_safety"]["cats"], "kids": pl["human_safety"]["humans"], "space_class": pl["space_class"], "height_in_max": pl["mature_size"]["height_in_max"], "tags": pl["personality_tags"]},
    }


if __name__ == "__main__":
    out = {"generated": time.strftime("%Y-%m-%d %H:%M %Z"), "scenarios": {}}
    for name, eng, cat, c, desc in SCENARIOS:
        t = time.time()
        m = e.enumerate_all(eng, cat, c, sample=400)
        m["description"] = desc
        m["cfg"] = c
        out["scenarios"][name] = m
        print(f"{name}: {round(time.time()-t)}s cov {m['overall']['pct_ge5']}/{m['overall']['pct_from1to4']}/{m['overall']['pct_zero']} wj {m['mean_weighted_jaccard']} never {m['never_shown_count']} xc {m['crosscheck']}", flush=True)
    out["peace_lily_v3_1"] = peace_lily_analysis()
    (HERE / "results").mkdir(exist_ok=True)
    (HERE / "results" / "variety_report.json").write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n")
    print("wrote results/variety_report.json")
