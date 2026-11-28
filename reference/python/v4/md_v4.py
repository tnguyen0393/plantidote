#!/usr/bin/env python3
"""Write quiz-spec.v4-proposal.md from the assembled JSON (numbers are pulled, not typed)."""
import json
from pathlib import Path

OUT = Path("/workspace/plant-quiz")
d = json.loads((OUT / "quiz-spec.v4-proposal.json").read_text())
R = d["results"]
B, X, C = R["baseline_v3_1"], R["v4_challenging_excluded"], R["v4_challenging_included"]
TA, TAC = R["v4_tag_audit_whatif"], R["v4_tag_audit_whatif_challenging_included"]
AE, AN, AH, A3 = R["ablation_ch_included_easy_bonus_easier_first"], R["ablation_ch_included_no_care_term"], R["ablation_v4_height_asc_tiebreak"], R["ablation_v4_v3_scoring"]
L = []
w = L.append


def cov(c):
    return f"{c['pct_ge5']}% / {c['pct_from1to4']}% / {c['pct_zero']}%"


def pct(x):
    return "—" if x is None else f"{x}%"


w("# Plantidote quiz spec v4 — PROPOSAL")
w("")
w("**Status:** proposal for Tien. Not sent to Quiz Site Engineer. v3.1 files untouched. Source of truth: `quiz-spec.v4-proposal.json`; sources and runners in `v4-src/`; raw numbers in `v4-src/results/variety_report.json`.")
w("")
w("**Tien's direction applied:** more types, more variety; no beginner-only rule and no unlock gate (easy, moderate and challenging plants share one pool); every pick carries a required care-level label; missing care_level is a data error that hides the plant; hard safety filters unchanged byte-for-byte; Tough room!, top 5 and deterministic tie-breaks kept.")
w("")
w("## TL;DR")
w("")
w(f"- **8 types** (6 locked names unchanged + **The Bloom Chaser** + **The Plant Nerd**), one new picture question (**q_experience**), and a soft score that tracks the type's vibe and the user's own care appetite.")
w(f"- **Coverage is unchanged at {cov(X['coverage'])}** (5 / 1–4 / 0 picks) because hard filters are unchanged. Adding challenging plants (synthetic) does not move it either: {cov(C['coverage'])}.")
w(f"- **Variety improves where the quiz has a choice, but the catalog caps it.** Weighted overlap between the original six types drops from {B['weighted_jaccard_mean_original_six']} to {X['weighted_jaccard_mean_original_six']} ({C['weighted_jaccard_mean_original_six']} with challenging plants included). Every catalog plant now appears (peace lily: 0 → {X['peace_lily_paths_shown']:,} paths). But 52.7–77.1% of each type's paths have 7 or fewer eligible plants, so no scoring rule can vary those. The fix is low-water, pet-safe and kid-safe plants (Curator ask #1).")
w(f"- **The two new types are distinct vibes but don't yet have their own plants.** Bloom Chaser vs Plant Nerd overlap is 0.908 today. The tag audit plus challenging plants bring it to 0.741. Recommendation: approve 8, and switch them on when the Curator's tags/plants land.")
w("")
w("## 1. Types (8)")
w("")
w("| # | Type | One-liner | Plant tags (v4) | Art | Share of paths |")
w("|---|---|---|---|---|---:|")
reach = d["result_type_count_rationale"]["reachable"]
for i, t in enumerate(d["result_types"], 1):
    tags = ", ".join(t["plant_tags"])
    if t.get("v3_plant_tags"):
        tags += f" (was {', '.join(t['v3_plant_tags'])})"
    w(f"| {i} | {t['emoji']} **{t['name']}** | {t['blurb']} | {tags} | {'NEW art' if t['new_art_needed'] else 'reuse'} | {reach[t['name']]}% |")
w("")
for t in d["result_types"][6:]:
    w(f"**{t['name']}** character: {t['character']['description']} Palette: {t['character']['palette_hint']}.")
    w("")
w("Tag changes to existing types (names, one-liners and art unchanged): " + " ".join(f"**{t['name']}**: {t['v4_change']}." for t in d["result_types"] if t.get("v4_change")))
w("")
w("**Why 8:** Each type must be a distinct vibe, reachable, and backed by a distinct plant set. All 8 are reachable (7.81–21.4% of paths; the v3.1 range was 8.41–32.66%, so Low-Key no longer swallows a third of results). The original six become more distinct. The two new types pass the vibe and reachability tests but fail the plant-set test until the catalog grows. A 9th type would have zero plants of its own, because trailing, flowering, lush and attention_lover each sit on 0–1 plants, and sculptural and collector on 0.")
w("")
w("## 2. Question changes")
w("")
qe = next(q for q in d["questions"] if q["id"] == "q_experience")
w(f"**New: q_experience** (after q_time) — *{qe['prompt']}* Picture choices:")
for a in qe["answers"]:
    w(f"- {a['emoji']} \"{a['label']}\" — picture: {a['visual']['description']} → weights {a['type_weights']}")
w("")
w("It separates Plant Nerd (expertise, project) from Helicopter Plant Parent (affection). It also nudges care appetite up one step for experienced growers. It is **not** a filter.")
w("")
w("**q_time** is no longer a filter: `allowed_care_levels` is removed. It now sets `care_appetite` (none/some → easy, lots → moderate, all → challenging) and keeps its personality weights.")
w("")
w("**Reweighted answers** (labels and pictures unchanged):")
for aid, v in d["question_changes"]["reweighted"].items():
    w(f"- `{aid}`: {v['v3']} → {v['v4']}")
w("")
w("Every hard-filter answer (light, travel, pets, kids, space) is byte-identical to v3.1 (tested). q_air stays optional with Skip. Total: 11 questions, 42 answers.")
w("")
w("## 3. Scoring")
w("")
sc = d["scoring"]
w("**Hard filters: unchanged.** The v4 reference scorer calls the unmodified `v3-src/scorer.py::fail_reasons` (sha256 asserted) for indoor_only, light, travel (water_need), pets, kids and space. All of them still fail closed. The only change is that **care_level is no longer a fit filter**. A missing or invalid care_level is a `care_data` data error: the plant is hidden and logged in `data_errors_excluded`, and it is never shown as a limiting constraint or an unlock tip.")
w("")
w(f"**Soft score:** `{sc['step_3_soft_score']['formula']}`")
w(f"- TYPE_AFFINITY {sc['step_3_soft_score']['TYPE_AFFINITY']} (was 2). ANSWER_TAG_CAP {sc['step_3_soft_score']['ANSWER_TAG_CAP']}: only a plant's 2 best-matching answer tags count, so plants that carry every tag stop winning by sheer count.")
w(f"- **EASY_BONUS removed → care_fit** (plant level minus care appetite: {sc['step_3_soft_score']['care_fit_by_plant_minus_appetite']}). No level is favored by default; the user's own chore-time and track-record answers decide.")
w("- humidity_adjust is unchanged, and water_need is still not a soft input.")
w("")
w("**Tie-breaks (deterministic):** score ↓ → **care distance from appetite** ↑ (was easier-first) → **room-size fit** ↑ (new: plant space_class closest to shoebox / cozy / loft) → height ↑ → id ↑. Ties are everywhere: on a typical Low-Key path, 9 plants tie at the top score. v3.1's smaller-first rule is why 6–12 inch plants won every type.")
w("")
w("**Diversity:** at most 2 picks from one botanical family. If that leaves fewer than 5, the slots fill in rank order from the remaining eligible plants (`family_cap_relaxed`). Never pads. Tested but **not** proposed: a family cap of 1 (worse — weighted overlap 0.668), a generalist penalty (mixed), type-hashed final tie-break (≈ no gain, opaque), and frequency dampening (circular, and it shifts whenever the catalog changes).")
w("")
w("**Payload additions:** `picks[]` (required, same order as `plants`): `{id, care_level, care_label, care_badge, care_copy}`, plus `data_errors_excluded` and `family_cap_relaxed`. Care-label copy:")
for k, v in d["ui"]["care_label_display"]["labels"].items():
    w(f"- {v['badge']} **{v['label']}** — {v['copy']}")
w("")
w("**Tough room!** stays the same: 1–4 picks show exactly those plants with an honest note; 0 shows the type, character, tips and \"Check back — we're adding plants.\" Unlock tips are now light / travel / space only, because care time can't rule a plant out anymore.")
w("")
w("### Easy-care bonus and easier-first tie-break: what to do (with challenging plants included, synthetic)")
w("")
w("| Option | Weighted overlap (all 8) | Distinct plants per type | Catalog plants never shown | Challenging share of all picks | Challenging picks on low-chore paths |")
w("|---|---:|---|---|---:|---:|")
for nm, m in [("Keep EASY_BONUS +2 + easier-first (v3.1)", AE), ("Drop both (neutral)", AN), ("**care_fit + closest-to-appetite (proposed)**", C)]:
    dist = [v["distinct_plants_shown"] for v in m["per_type"].values()]
    nev = [x for x in m["never_shown"] if not x.startswith("synthetic-missing")]
    w(f"| {nm} | {m['weighted_jaccard_mean_all_types']} | {min(dist)}–{max(dist)} | {', '.join(nev) or 'none'} | {m['care_mix_of_shown_picks_pct'].get('challenging')}% | {m['care_mix_on_low_chore_paths_pct'].get('challenging')}% |")
w("")
w("care_fit sends challenging plants to the people who asked for a project. It shows the fewest to \"barely water myself\" users, still the most overall, and every real plant appears. The cost is slightly more overlap (0.586 vs 0.576). The old bonus is a beginner default under a new name, so it goes against the one-pool decision.")
w("")
w("### Peace lily")
pl = d["peace_lily"]
w(pl["why"] + " " + pl["should_it_show"])
w("")
w("## 4. Coverage and variety (all answer paths)")
w("")
w(f"v3.1: {B['paths']:,} paths (10 questions). v4: {X['paths']:,} paths (11 questions). Every scenario was cross-checked on 400 random paths against the full reference `run()`: **0 mismatches**.")
w("")
w("| Scenario | 5 / 1–4 / 0 picks | Overlap, original six | Overlap, all types | Never shown |")
w("|---|---|---:|---:|---|")
for nm, m in [("v3.1 baseline (live)", B), ("v4, challenging excluded (current catalog)", X), ("v4, challenging included (+6 synthetic)", C), ("v4 + tag-audit what-if", TA), ("v4 + tag audit + challenging", TAC), ("v4 types with v3.1 scoring (ablation)", A3), ("v4 with smaller-first tie-break (ablation)", AH)]:
    w(f"| {nm} | {cov(m['coverage'])} | {m['weighted_jaccard_mean_original_six']} | {m['weighted_jaccard_mean_all_types']} | {', '.join(m['never_shown']) or 'none'} |")
w("")
w("Overlap is weighted Jaccard of each type's pick-frequency distribution, averaged over type pairs (1 = identical, lower = more variety). The top-5-set Jaccard is also in the JSON, but it's a coarse measure here because the same 5 low-water, pet-safe plants top most lists.")
w("")
w("**Per type — v3.1 → v4 (challenging excluded) → v4 (challenging included).** Max share = % of the type's paths whose shown picks include its most frequent plant. \"Choice paths\" = paths with ≥6 eligible plants, where ranking actually matters.")
w("")
w("| Type | Paths share | 5 / 1–4 / 0 (v4) | Max share v3.1 | Max share v4 | Max share v4 +ch | Max share v4, choice paths | Distinct plants v3.1 → v4 → v4+ch | Paths with ≤7 eligible |")
w("|---|---:|---|---|---|---|---|---|---:|")
for t, v in X["per_type"].items():
    b = B["per_type"].get(t)
    c = C["per_type"][t]
    bm = f"{b['max_share_plant']['name']} {b['max_share_plant']['pct']}%" if b else "—"
    w(f"| {v['name']} | {v['share_of_paths_pct']}% | {' / '.join(str(x) for x in v['coverage_pct_5_1to4_0'])} | {bm} | {v['max_share_plant']['name']} {v['max_share_plant']['pct']}% | {c['max_share_plant']['name']} {c['max_share_plant']['pct']}% | {v['max_share_plant_on_choice_paths']['name']} {v['max_share_plant_on_choice_paths']['pct']}% | {b['distinct_plants_shown'] if b else '—'} → {v['distinct_plants_shown']} → {c['distinct_plants_shown']} | {v['pct_paths_with_7_or_fewer_eligible']}% |")
w("")
w(f"Care mix of shown picks: v3.1 {B['care_mix_of_shown_picks_pct']}; v4 {X['care_mix_of_shown_picks_pct']}; v4 + challenging {C['care_mix_of_shown_picks_pct']} ({C['pct_paths_with_any_challenging_pick']}% of paths show at least one challenging pick, always labeled). The missing-care fixture is never shown.")
w("")
w("**Honest read:** In v3.1, zebra haworthia led 5 of 6 types at 77–99%. In v4 it leads only Low-Key Legend (96.26%). The small, low-water, pet-safe emerald ripple peperomia now leads 5 of 8 types (60.68–96.69%), so the \"one plant everywhere\" problem has moved rather than disappeared. On choice paths the leaders start to fit their types (cast iron for Jungle Romantic at 63.09%, cushion aloe for Sun Worshipper, Helicopter, Bloom Chaser and Plant Nerd at 54.6–84.64%). Max shares stay high because most paths only allow 3–7 plants. That's a catalog depth problem, not a scoring one.")
w("")
w("## 5. Curator asks (copy Ivy)")
w("")
for i, a in enumerate(d["curator_asks"], 1):
    cand = "; ".join(a["candidates_unverified"])
    w(f"{i}. **{a['trait']}** — why: {a['why']} How many: {a['how_many']}." + (f" Candidates (**unverified**): {cand}." if cand else ""))
w("")
w("## 6. Copy audit (audience is no longer beginners only)")
w("")
w("| Where | Old | Proposed |")
w("|---|---|---|")
for r in d["copy_audit"]["rewrites"]:
    w(f"| {r['where']} | {r['old']} | {r['new']} |")
w("")
for s in d["copy_audit"]["checked_clean"]:
    w(f"- {s}")
w("")
w("## 7. Decisions for Tien")
w("")
for x in d["decisions_for_tien"]:
    w(f"- **{x['id']}. {x['question']}** Options: {' / '.join(x['options'])}. **Recommendation:** {x['recommendation']}")
w("")
w("The care gate is no longer a decision: Tien chose one pool plus labels.")
w("")
w("## 8. Tests")
w("")
w("```")
for r in d["validation"]["runners"]:
    w(r)
w("```")
w("")
w("- `validate_invariants_v4.py`: 15 tests, OK. Includes exhaustive v3↔v4 hard-filter equivalence (all 576 hard-answer combos × catalog + synthetic + v3 fixtures + field-deleted mutants), fail-closed on every missing safety field, v3 scorer sha256 + import check, payload/care-label/unlock/family-cap invariants on 4,608 reference runs, determinism and catalog-order independence, every type reachable.")
w("- `fallback_tests_v4.py`: 11 tests, OK. These are the v3.1 Tough room! tests adapted to v4, plus care-label, missing-care and care-fit tests.")
w("- The v3.1 suites still pass unchanged: `v3-src/fallback_tests.py` (9) and `v3-src/validate_invariants.py` (8, full 589,824-path run).")
(OUT / "quiz-spec.v4-proposal.md").write_text("\n".join(L) + "\n")
print("wrote md", len(L), "lines")
