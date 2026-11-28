"""Plantidote v4 reference scorer.

Hard filters indoor_only, light, travel, pets, kids and space are evaluated by the
UNMODIFIED v3.1 function `v3-src/scorer.py::fail_reasons` (imported, not copied).
v4 changes only:
  * care_level is no longer a fit filter. easy/moderate/challenging share one pool.
    A missing/invalid care_level is a data error ("care_data") and the plant is
    excluded from display. It is never an unlock tip and never a limiting constraint.
  * soft score: type affinity 3, answer-tag cap, care-fit term (cfg), family cap.
  * each pick carries a required care_level label.
"""
from __future__ import annotations

import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from constants_v4 import (  # noqa: E402
    HUM_ORDER, MATCHING_TAGS_V4, CARE_LEVELS_V4, CARE_ORDER_V4, CARE_DATA_REASON,
    CARE_APPETITE_BY_TIME, EXPERIENCE_APPETITE_STEP, CARE_FIT, CARE_LABELS,
    TYPE_AFFINITY, ANSWER_TAG_CAP, MAX_PER_FAMILY, RESULT_SET_SIZE,
    UNLOCK_HINT_MAX, PLAIN_WORDS, LONG_ABSENCE_TIP_MESSAGE, render_unlock_tip,
)
import scorer as v3  # noqa: E402  (v3-src/scorer.py, read-only)
from activation import apply_routing  # noqa: E402

FILTER_ORDER = ["indoor_only", "light", "care_data", "travel", "pets", "kids", "space"]
# care_level is no longer a user-fit filter, so it is not an unlock tip.
UNLOCK_FILTER_ORDER_V4 = ["light", "travel", "space"]

DEFAULT_CFG = {
    "type_affinity": TYPE_AFFINITY,
    "answer_tag_cap": ANSWER_TAG_CAP,
    "care_term": "care_fit",      # "care_fit" (v4) | "easy_bonus" (v3: +2 if easy) | "none"
    "tie_break": "fit_first",     # "fit_first" (proposed) | "easier_first" (v3) | "none"
    "max_per_family": MAX_PER_FAMILY,
    "generalist_penalty": 0,
    "size_tie_break": "size_fit",  # "size_fit" (v4) | "height_asc" (v3)
    "final_tie_break": "id",
    "force_all_live": False,       # True only for the D1 diagnostic enumeration
}


def care_valid(p):
    return p.get("care_level") in CARE_LEVELS_V4


def combine(answers, types_or_order, cfg=None):
    """types_or_order: the types list (dicts, preferred) or a list of type ids.

    When types are passed, inactive-type weights are routed to their fallback
    unless cfg["force_all_live"] is true (diagnostic run only).
    Returns (hc, type_weights_after_routing, tags, hum, rtype, type_weights_raw, routes).
    """
    cfg = cfg or DEFAULT_CFG
    if types_or_order and isinstance(types_or_order[0], dict):
        types = types_or_order
        type_order = [t["id"] for t in types]
    else:
        types = None
        type_order = types_or_order
    hc, tw, tags, hum, rtype = v3.combine(answers, type_order)
    t = next((CARE_APPETITE_BY_TIME[a["id"]] for a in answers if a["id"] in CARE_APPETITE_BY_TIME), 0)
    e = next((EXPERIENCE_APPETITE_STEP[a["id"]] for a in answers if a["id"] in EXPERIENCE_APPETITE_STEP), 0)
    appetite = min(2, t + e)
    hc["allowed_care_levels"] = list(CARE_LEVELS_V4)   # one pool; informational only
    hc["exclude_challenging"] = False
    hc["care_appetite"] = CARE_LEVELS_V4[appetite]
    raw, routes = dict(tw), {}
    if types is not None:
        tw, raw, rtype, routes = apply_routing(tw, types, cfg)
    return hc, tw, tags, hum, rtype, raw, routes


def fail_reasons(p, hc, mode):
    # v3 fail_reasons is called with every care level it accepts so that its own
    # care_level branch can only fire for challenging/missing; that reason is then
    # replaced by the v4 data check. All other branches are v3 byte-for-byte.
    hc3 = dict(hc, allowed_care_levels=["easy", "moderate"])
    reasons3, p2 = v3.fail_reasons(p, hc3, mode)
    other = [r for r in reasons3 if r != "care_level"]
    bad = not care_valid(p)
    return [r for r in FILTER_ORDER if r in other or (r == CARE_DATA_REASON and bad)], p2


def care_fit(p, hc):
    d = CARE_ORDER_V4[p["care_level"]] - CARE_ORDER_V4[hc["care_appetite"]]
    return CARE_FIT[d]


def soft_score(p, tags, rtype, hum, types, hc, cfg=DEFAULT_CFG):
    ptags = [t for t in (p.get("personality_tags") or []) if t in MATCHING_TAGS_V4]
    pts = sorted((tags.get(t, 0) for t in ptags), reverse=True)
    cap = cfg["answer_tag_cap"]
    s = sum(pts[:cap] if cap else pts)
    type_tags = next(t for t in types if t["id"] == rtype)["plant_tags"]
    s += cfg["type_affinity"] * len(set(ptags) & set(type_tags))
    # humidity_adjust: identical to v3.1 (air humidity only)
    if hum is not None and p.get("humidity") in HUM_ORDER:
        d = HUM_ORDER[p["humidity"]] - HUM_ORDER[hum]
        s += 1 if d == 0 else (-2 if d >= 2 else 0)
    gp = cfg.get("generalist_penalty", 0)
    if gp:
        others = sum(1 for t in types if t["id"] != rtype and set(ptags) & set(t["plant_tags"]))
        s -= gp * others
    if cfg["care_term"] == "care_fit":
        s += care_fit(p, hc)
    elif cfg["care_term"] == "easy_bonus" and p["care_level"] == "easy":
        s += 2
    return s


def _care_tb(p, hc, cfg):
    if cfg["tie_break"] == "easier_first":
        return CARE_ORDER_V4[p["care_level"]]
    if cfg["tie_break"] == "fit_first":
        return abs(CARE_ORDER_V4[p["care_level"]] - CARE_ORDER_V4[hc["care_appetite"]])
    return 0


SIZE_ORDER = {"small": 0, "medium": 1, "large": 2}


def _size_tb(p, hc, cfg):
    """size_fit: plants whose space_class is closest to the room's size answer
    (shoebox=small, cozy=medium, loft=large) first, then smaller height.
    height_asc (v3): smaller height first."""
    hmax = (p.get("mature_size") or {}).get("height_in_max") or 10**9
    if cfg.get("size_tie_break") == "size_fit":
        d = abs(SIZE_ORDER.get(p.get("space_class"), 9) - SIZE_ORDER[hc["max_size"]])
        return (d, hmax)
    return (0, hmax)


def _final_tb(p, rtype, cfg):
    if cfg.get("final_tie_break") == "type_hash":
        import hashlib
        return hashlib.sha1(f"{rtype}:{p['id']}".encode()).hexdigest()
    return p["id"]


def rank_key_ok(p, score, hc, cfg=DEFAULT_CFG, rtype=""):
    return (-score, _care_tb(p, hc, cfg), _size_tb(p, hc, cfg), _final_tb(p, rtype, cfg), p["id"])


def rank_key_tough(p, hc, cfg=DEFAULT_CFG):
    hmax = (p.get("mature_size") or {}).get("height_in_max") or 10**9
    return (_care_tb(p, hc, cfg), hmax, p["id"])


def select_top(ranked, cfg=DEFAULT_CFG, n=RESULT_SET_SIZE):
    """Pass 1: at most max_per_family per botanical family. Pass 2: fill to n from
    the rest in rank order. Never pads with ineligible plants. Output keeps rank order."""
    cap = cfg["max_per_family"]
    chosen, fam, relaxed = [], Counter(), False
    fam_of = lambda p: p.get("family") or ("_" + p["id"])  # noqa: E731
    for i, p in enumerate(ranked):
        if len(chosen) >= n:
            break
        if cap is not None and fam[fam_of(p)] >= cap:
            continue
        chosen.append(i)
        fam[fam_of(p)] += 1
    if len(chosen) < n:
        for i in range(len(ranked)):
            if len(chosen) >= n:
                break
            if i not in chosen:
                chosen.append(i)
                relaxed = True
    chosen.sort()
    return [ranked[i] for i in chosen], relaxed


def compute_unlock_hints(plants, hc, mode):
    hints = []
    for f in UNLOCK_FILTER_ORDER_V4:
        k = sum(1 for raw in plants if fail_reasons(raw, hc, mode)[0] == [f])
        if k:
            hints.append({"filter": f, "would_unlock": k, "tip_plain_words": render_unlock_tip(f, k)})
    return sorted(hints, key=lambda h: (-h["would_unlock"], UNLOCK_FILTER_ORDER_V4.index(h["filter"])))[:UNLOCK_HINT_MAX]


def compute_limiting_constraints(plants, hc, mode):
    counts = Counter()
    for raw in plants:
        for r in fail_reasons(raw, hc, mode)[0]:
            if r != CARE_DATA_REASON:
                counts[r] += 1
    out = [{"id": k, "excluded_count": v, "plain_words": PLAIN_WORDS[k]} for k, v in counts.items() if v]
    out.sort(key=lambda x: (-x["excluded_count"], x["id"]))
    return out


def pick_payload(p):
    lvl = p["care_level"]
    return {"id": p["id"], "care_level": lvl, "care_label": CARE_LABELS[lvl]["label"],
            "care_badge": CARE_LABELS[lvl]["badge"], "care_copy": CARE_LABELS[lvl]["copy"]}


def run(answer_ids, plants, mode, amap, types, cfg=DEFAULT_CFG):
    answers = [amap[i] for i in answer_ids]
    hc, tw, tags, hum, rtype, weights_raw, routes = combine(answers, types, cfg)
    pool = []
    data_errors = []
    for rec in plants:
        reasons, p2 = fail_reasons(rec, hc, mode)
        if not reasons:
            pool.append(p2)
        elif CARE_DATA_REASON in reasons:
            data_errors.append(rec["id"])
    n = len(pool)
    status = "ok" if n >= RESULT_SET_SIZE else ("tough_room_partial" if n else "tough_room_empty")
    scores = {p["id"]: soft_score(p, tags, rtype, hum, types, hc, cfg) for p in pool}
    relaxed = False
    if status == "ok":
        ranked = sorted(pool, key=lambda p: rank_key_ok(p, scores[p["id"]], hc, cfg, rtype))
        shown_p, relaxed = select_top(ranked, cfg)
    else:
        shown_p = sorted(pool, key=lambda p: rank_key_tough(p, hc, cfg))
    shown = [p["id"] for p in shown_p]
    return {
        "result_type": rtype,
        "type_weights": tw,
        "type_weights_raw": weights_raw,
        "inactive_routes": routes,
        "combined_hard_constraints": hc,
        "eligible_count": n,
        "status": status,
        "top_plants": shown,
        "plants": shown,
        "picks": [pick_payload(p) for p in shown_p],
        "scores": scores,
        "family_cap_relaxed": relaxed,
        "data_errors_excluded": data_errors,
        "unlock_hints": compute_unlock_hints(plants, hc, mode) if status != "ok" else [],
        "limiting_constraints": compute_limiting_constraints(plants, hc, mode),
        "long_absence_tip": bool(hc.get("long_absence_tip")),
        "long_absence_tip_message": LONG_ABSENCE_TIP_MESSAGE if hc.get("long_absence_tip") else None,
        "mode": mode,
    }
