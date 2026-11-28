#!/usr/bin/env python3
"""Write quiz-spec.v4.json and quiz-spec.v4.md. Does not touch v3.1 or the proposal files."""
from __future__ import annotations

import json
from copy import deepcopy
from pathlib import Path

HERE = Path(__file__).resolve().parent
OUT = Path("/workspace/plant-quiz")
Q = json.loads((HERE / "questions.v4.json").read_text())
T = json.loads((HERE / "types.v4.json").read_text())
PROP = json.loads((OUT / "quiz-spec.v4-proposal.json").read_text())
EXPECTED = json.loads((HERE / "expected_v4.json").read_text())
LAUNCH = json.loads((HERE / "results" / "launch_official.json").read_text())
DIAG = json.loads((HERE / "results" / "variety_report.json").read_text())
V31 = json.loads((OUT / "quiz-spec.v3.1.json").read_text())

SIX = ["low_key_legend", "jungle_romantic", "sun_worshipper", "cozy_homebody", "tiny_curator", "doting_parent"]
TNAME = {t["id"]: t["name"] for t in T}
APPROVED_ON = "2026-11-27"


def wj(pairs, types):
    vals = [v for k, v in pairs.items() if all(x in types for x in k.split("|")) and v is not None]
    return (round(sum(vals) / len(vals), 3), max(vals)) if vals else (None, None)


def per_type_block(m, live_only=True):
    out = {}
    for t, v in m["per_type"].items():
        if live_only and v.get("share_of_all_paths_pct") == 0 and not v.get("max_share_plant"):
            out[t] = {
                "name": TNAME[t],
                "share_of_paths_pct": 0.0,
                "live": False,
                "note": "Inactive on this catalog; weights routed to fallback. Not assigned as result_type.",
            }
            continue
        out[t] = {
            "name": TNAME[t],
            "share_of_paths_pct": v["share_of_all_paths_pct"],
            "coverage_pct_5_1to4_0": [v["coverage"]["pct_ge5"], v["coverage"]["pct_from1to4"], v["coverage"]["pct_zero"]],
            "max_share_plant": v["max_share_plant"],
            "max_share_plant_on_choice_paths": v.get("choice_paths_max_share_plant"),
            "distinct_plants_shown": v["distinct_plants_shown"],
            "pct_paths_with_7_or_fewer_eligible": v.get("pct_paths_with_7_or_fewer_eligible"),
            "top5_by_frequency": v["top5_by_frequency"],
        }
    return out


def build():
    spec = {}
    spec["spec_version"] = "4.0.0"
    spec["status"] = "final"
    spec["approved_on"] = APPROVED_ON
    spec["supersedes"] = "3.1.0"
    spec["v3_1_files_kept_intact"] = True
    spec["proposal_files_kept_intact"] = ["quiz-spec.v4-proposal.json", "quiz-spec.v4-proposal.md"]
    spec["owner"] = "Quiz Designer"
    spec["consumer"] = "Quiz Site Engineer; plant-trait requests also consumed by Plant Data Curator"
    spec["product"] = {
        "name": "Plantidote",
        "hook": "A fun 'which plant are you' personality result plus practical indoor plant picks, each labeled easy, moderate or challenging.",
        "audience": "Anyone with an indoor spot, from zero-plant newcomers to propagation-jar people. Easy, moderate and challenging plants share one pool; every pick shows its care level.",
        "catalog": "Indoor houseplants only. Outdoor plants are out of scope.",
        "stack_note": V31["product"]["stack_note"],
    }
    ld = deepcopy(V31["locked_decisions"])
    ld["type_count"] = 8
    ld["type_names"] = [t["name"] for t in T]
    ld["type_names_locked"] = True
    ld["gated_types_until_activation"] = ["The Bloom Chaser", "The Plant Nerd"]
    ld["care_levels_in_pool"] = ["easy", "moderate", "challenging"]
    ld["care_level_label_required_on_every_pick"] = True
    spec["locked_decisions"] = ld
    spec["approved_decisions"] = [
        {"id": "D1", "approved_on": APPROVED_ON, "decision": "8 types. Bloom Chaser and Plant Nerd go live only once each type's frequency-top-5 Jaccard with every other type in the 8-type set is ≤ 0.75. Until then their type weights are routed to Sun Worshipper and Helicopter Plant Parent respectively.", "options_considered": ["6 (no change)", "7 (+ Bloom Chaser)", "8 (+ Bloom Chaser + Plant Nerd)", "9+"]},
        {"id": "D2", "approved_on": APPROVED_ON, "decision": "Add q_experience ('Your plant track record, no judgment:'). Personality and care-appetite signal; not a filter.", "options_considered": ["Add it", "Skip it"]},
        {"id": "D3", "approved_on": APPROVED_ON, "decision": "Replace EASY_BONUS with care_fit from chore time plus track record.", "options_considered": ["Keep EASY_BONUS +2", "Drop it (no care term)", "care_fit"]},
        {"id": "D4", "approved_on": APPROVED_ON, "decision": "Care tie-break is closest-to-appetite, not easier-first.", "options_considered": ["easier-first", "closest-to-appetite", "none"]},
        {"id": "D5", "approved_on": APPROVED_ON, "decision": "Size tie-break is room-size-fit (space_class closest to the room answer, then height), not smaller-first.", "options_considered": ["smaller-first (v3.1)", "room-size-fit"]},
        {"id": "D6", "approved_on": APPROVED_ON, "decision": "Care-label copy as drafted in ui.care_label_display.labels."},
        {"id": "D7", "approved_on": APPROVED_ON, "decision": "Ask the Curator to add the collector tag and review the 22-row tag-fix list. Handoff: v4-src/curator-handoff-v4.md."},
    ]
    spec["plant_data_source"] = {
        "path": "/workspace/plant-quiz-data/plants.json",
        "count": 30,
        "edited": False,
        "challenging_records_today": 0,
        "synthetic_test_fixtures": "v4-src/fixtures_challenging.json (6 challenging + 1 missing-care; test-only, never shipped)",
        "curator_handoff": "v4-src/curator-handoff-v4.md",
    }
    enums = deepcopy(PROP["enums"])
    spec["enums"] = enums
    spec["ui"] = PROP["ui"]
    spec["result_types"] = T
    ev = EXPECTED["activation"]
    spec["activation"] = {
        "rule": ev["rule"],
        "metric": ev["metric"],
        "threshold": ev["threshold"],
        "gated_types": ["bloom_chaser", "plant_nerd"],
        "fallback_while_inactive": {"bloom_chaser": "sun_worshipper", "plant_nerd": "doting_parent"},
        "how_to_measure": "Run a diagnostic full enumeration with cfg.force_all_live=true (python3 v4-src/check_activation.py). Build each type's frequency-top-5 plant-id set (ties broken by id ASC). Jaccard(A,B)=|A∩B|/|A∪B|. A gated type may be set live when its Jaccard with every other type in the 8-type set is ≤ 0.75. Types may activate independently. Setting result_types[].live is a spec edit after the bar is met; the scorer does not flip the flag itself.",
        "current_catalog_measurement": {
            "catalog": ev["catalog"],
            "measured_on": "2026-11-27",
            "signatures": ev["signatures"],
            "evaluation": ev["evaluation"],
            "launch_live_ids": ev["launch_live_ids"],
            "verdict": "Both Bloom Chaser and Plant Nerd are inactive. Each has max Jaccard 1.0 (identical frequency-top-5 set to Low-Key Legend, Jungle Romantic, Sun Worshipper, Helicopter Plant Parent, and each other).",
        },
    }
    spec["questions"] = Q
    spec["question_changes_from_v3_1"] = PROP["question_changes"]
    spec["scoring"] = PROP["scoring"]
    # Strip leftover "proposed" wording in scoring if any
    sc = json.dumps(spec["scoring"])
    sc = sc.replace("(proposed)", "(v4)").replace("proposed", "specified")
    spec["scoring"] = json.loads(sc)
    spec["peace_lily"] = PROP["peace_lily"]
    wj6 = wj(LAUNCH["weighted_jaccard"], SIX)
    j56 = wj(LAUNCH["signature_top5_jaccard"], SIX)
    wj6_diag = wj(DIAG["scenarios"]["v4_challenging_excluded"]["weighted_jaccard"], SIX)
    spec["results"] = {
        "launch_current_catalog": {
            "description": "Official v4 launch matching: 6 live types, gated types routed, current 30-plant catalog, 2,359,296 paths.",
            "paths": LAUNCH["paths"],
            "coverage": LAUNCH["overall"],
            "weighted_jaccard_mean_live_types": wj6[0],
            "weighted_jaccard_max_live_types": wj6[1],
            "top5_set_jaccard_mean_live_types": j56[0],
            "top5_set_jaccard_max_live_types": j56[1],
            "never_shown": LAUNCH["never_shown"],
            "peace_lily_paths_shown": LAUNCH["appearances_overall"].get("peace-lily"),
            "care_mix_of_shown_picks_pct": LAUNCH.get("care_mix_of_shown_picks_pct"),
            "crosscheck": LAUNCH["crosscheck"],
            "per_type": per_type_block(LAUNCH),
            "note_on_type_shares": "Helicopter Plant Parent is 36.36% of paths and Sun Worshipper 27.31% because inactive Plant Nerd and Bloom Chaser weights are routed to them. This is expected launch behavior and will rebalance when those types activate.",
        },
        "diagnostic_all_eight_active": {
            "description": "Diagnostic only (force_all_live). Used to measure the activation rule. Not launch matching.",
            "coverage": DIAG["scenarios"]["v4_challenging_excluded"]["overall"],
            "weighted_jaccard_mean_original_six": wj6_diag[0],
            "bloom_chaser_max_top5_jaccard": ev["evaluation"]["bloom_chaser"]["max_jaccard"],
            "plant_nerd_max_top5_jaccard": ev["evaluation"]["plant_nerd"]["max_jaccard"],
            "per_type_shares_pct": {t: v["share_of_all_paths_pct"] for t, v in DIAG["scenarios"]["v4_challenging_excluded"]["per_type"].items()},
        },
        "challenging_plants": {
            "description": "Same v4 scoring, catalog plus 6 synthetic challenging fixtures (test-only). Coverage unchanged at 74.65/25.35/0. Hard filters do not relax. See variety_report.json scenario v4_challenging_included.",
            "coverage": DIAG["scenarios"]["v4_challenging_included"]["overall"],
            "pct_paths_with_any_challenging_pick_when_all_eight_active": DIAG["scenarios"]["v4_challenging_included"]["pct_paths_with_any_challenging"],
            "care_mix_of_shown_picks_pct_when_all_eight_active": DIAG["scenarios"]["v4_challenging_included"]["care_mix_of_shown_picks_pct"],
        },
    }
    spec["copy_rewrites_applied"] = [r for r in PROP["copy_audit"]["rewrites"] if "plantidote-docs" not in r["where"]]
    spec["copy_left_for_seo_content_editor"] = [r for r in PROP["copy_audit"]["rewrites"] if "plantidote-docs" in r["where"]]
    spec["validation"] = {
        "golden_expected_results": "v4-src/expected_v4.json",
        "runners": [
            "python3 v4-src/validate_invariants_v4.py",
            "python3 v4-src/fallback_tests_v4.py",
            "python3 v4-src/check_activation.py",
            "python3 v4-src/build_expected_v4.py",
        ],
        "v3_1_suites_still_pass_and_must_not_be_edited": [
            "v3-src/fallback_tests.py",
            "v3-src/validate_invariants.py",
        ],
    }
    return spec


def write_md(spec):
    L = []
    w = L.append
    ev = spec["activation"]
    launch = spec["results"]["launch_current_catalog"]
    w("# Plantidote quiz spec v4")
    w("")
    w(f"**Status:** FINAL. Approved {spec['approved_on']} (America/Chicago). Supersedes v3.1.0. v3.1 files and the v4-proposal files are kept intact. Source of truth: `quiz-spec.v4.json`. Reference scorer, tests, and golden results: `v4-src/`.")
    w("")
    w("## Approved decisions (D1–D7, 2026-11-27)")
    w("")
    for d in spec["approved_decisions"]:
        w(f"- **{d['id']}.** {d['decision']}")
    w("")
    w("## Activation rule (D1)")
    w("")
    w(ev["rule"])
    w("")
    w(ev["how_to_measure"])
    w("")
    w("**Fallback while inactive:** Bloom Chaser type weights are added to Sun Worshipper (`sun_worshipper`). Plant Nerd type weights are added to Helicopter Plant Parent (`doting_parent`). The inactive type is then excluded from result_type argmax. `type_weights_raw` keeps the unrouted sums; `type_weights` and `result_type` are post-routing; `inactive_routes` names the mapping in effect.")
    w("")
    w("**Current catalog (30 indoor plants, measured 2026-11-27):** both types are inactive. Bloom Chaser max top-5 Jaccard = 1.0, blocked by Low-Key Legend, Jungle Romantic, Sun Worshipper, Helicopter Plant Parent, and Plant Nerd (identical frequency-top-5 set: emerald ripple peperomia, zebra haworthia, cushion aloe, cast iron plant, burro's tail). Plant Nerd max top-5 Jaccard = 1.0, blocked by the same types. Recheck with `python3 v4-src/check_activation.py` after a catalog or tag update.")
    w("")
    w("## Types (8)")
    w("")
    w("| # | Type | One-liner | Plant tags | Art | Live at launch | Share of launch paths |")
    w("|---|---|---|---|---|---|---:|")
    for i, t in enumerate(spec["result_types"], 1):
        tags = ", ".join(t["plant_tags"])
        live = "yes" if t["live"] else f"no — routes to {TNAME[t['fallback_while_inactive']]}"
        share = launch["per_type"][t["id"]].get("share_of_paths_pct", 0)
        w(f"| {i} | {t['emoji']} **{t['name']}** | {t['blurb']} | {tags} | {'NEW art' if t['new_art_needed'] else 'reuse'} | {live} | {share}% |")
    w("")
    for t in spec["result_types"][6:]:
        w(f"**{t['name']}** character: {t['character']['description']} Palette: {t['character']['palette_hint']}.")
        w("")
    w("Existing-type tag changes (names, one-liners, and art unchanged): Sun Worshipper is `sun_lover` only; Cozy Homebody is `low_light_tolerant` + `trailing`; Helicopter Plant Parent is `attention_lover` + `humidity_lover`.")
    w("")
    w("Launch type shares are uneven on purpose: Helicopter Plant Parent is 36.36% of paths and Sun Worshipper 27.31% because the two inactive types' weights are routed to them. This rebalances when those types activate.")
    w("")
    w("## Questions")
    w("")
    w("11 questions, 42 picture answers. **New: q_experience** after q_time — *Your plant track record, no judgment:* Clean slate / a few wins and funerals / kept a fussy one alive / cuttings in jars. Not a filter. **q_time** no longer filters care_level; it sets `care_appetite` (none/some → easy, lots → moderate, all → challenging) plus type weights. Humidity stays optional with Skip. Every hard-filter answer (light, travel, pets, kids, space) is byte-identical to v3.1.")
    w("")
    w("## Scoring")
    w("")
    w("**Hard filters unchanged.** The v4 scorer calls the unmodified `v3-src/scorer.py::fail_reasons` (sha256 asserted in tests) for indoor_only, light, travel (`water_need`), pets, kids, and space. All still fail closed.")
    w("")
    w("**Care level is not a fit filter.** Easy, moderate, and challenging plants share one pool. A missing or invalid `care_level` is a `care_data` error: the plant is hidden, listed in `data_errors_excluded`, and never used as a limiting constraint or unlock tip.")
    w("")
    w("**Every pick carries a required care label** (`picks[]`: `id`, `care_level`, `care_label`, `care_badge`, `care_copy`):")
    for k, v in spec["ui"]["care_label_display"]["labels"].items():
        w(f"- {v['badge']} **{v['label']}** — {v['copy']}")
    w("")
    w("**Soft score:** sum of the plant's top 2 answer-tag weights + type affinity 3 × shared tags with the result type + unchanged air-humidity adjust + care_fit (exact appetite match +2, one step easier +1, one step harder −1, two steps harder −3, two steps easier 0). EASY_BONUS is removed. `water_need` is not a soft input.")
    w("")
    w("**Tie-breaks (deterministic):** score ↓, care distance from appetite ↑, room-size fit ↑, height ↑, id ↑. Tough room! lists ignore soft score and use care distance, height, id. Diversity: at most 2 picks from one botanical family, filling to 5 from remaining eligible plants if needed (`family_cap_relaxed`). Never pads.")
    w("")
    w("**Tough room!** unchanged (1–4 show exactly those plants plus an honest note; 0 shows the type, character, tips, and “Check back — we're adding plants.”). Unlock tips are light, travel, and space only.")
    w("")
    w("**Peace lily.** Mostly hard filters, correctly: toxic to pets and kids and high water, so excluded on 581,632 of 589,824 v3.1 paths (98.6%). On the 8,192 safe paths it lost on the old smaller-first tie-break. It should show on those safe paths. v4 launch matching shows it on 2,496 of 2,359,296 paths.")
    w("")
    w("## Coverage and variety (launch matching, current catalog)")
    w("")
    c = launch["coverage"]
    w(f"{launch['paths']:,} paths (11 questions). **{c['pct_ge5']}% / {c['pct_from1to4']}% / {c['pct_zero']}%** get 5 / 1–4 / 0 picks — unchanged from v3.1, because the hard filters did not change. Every catalog plant is shown on at least one path (peace lily included). Weighted overlap among the 6 live types is {launch['weighted_jaccard_mean_live_types']} (v3.1 was 0.6). Cross-check: {launch['crosscheck']['sampled_paths']} random paths vs the reference `run()`, mismatches {launch['crosscheck']['mismatches_vs_reference_run']}.")
    w("")
    w("| Type | Launch share | 5 / 1–4 / 0 | Most frequent plant in the top 5 | Distinct plants shown |")
    w("|---|---:|---|---|---:|")
    for t, v in launch["per_type"].items():
        if not v.get("max_share_plant"):
            w(f"| {v['name']} | 0% | — (inactive) | — | 0 |")
            continue
        mx = v["max_share_plant"]
        cov = " / ".join(str(x) for x in v["coverage_pct_5_1to4_0"])
        w(f"| {v['name']} | {v['share_of_paths_pct']}% | {cov} | {mx['name']} {mx['pct']}% | {v['distinct_plants_shown']} |")
    w("")
    w("Adding synthetic challenging plants (test-only) does not change the 5 / 1–4 / 0 split. Variety is still capped by the catalog: most short lists are week-plus travel with pets or kids. The Curator handoff lists the plants and tags that will move this.")
    w("")
    w("## Engineer notes")
    w("")
    w("Golden cases: `v4-src/expected_v4.json` (every fallback, production preview, and activation case). Port those as tests. Runners are listed in `validation.runners`. Do not edit `v3-src/` or `quiz-spec.v3.1.*`.")
    w("")
    w("## Curator and content")
    w("")
    w("Tag and catalog requests: `v4-src/curator-handoff-v4.md`. The flagged line in `plantidote-docs/plant-picks-by-personality.md` stays with the SEO & Content Editor and was not edited here.")
    (OUT / "quiz-spec.v4.md").write_text("\n".join(L) + "\n")
    print("wrote quiz-spec.v4.md", len(L), "lines")


if __name__ == "__main__":
    spec = build()
    (OUT / "quiz-spec.v4.json").write_text(json.dumps(spec, indent=2, ensure_ascii=False) + "\n")
    print("wrote quiz-spec.v4.json")
    write_md(spec)
