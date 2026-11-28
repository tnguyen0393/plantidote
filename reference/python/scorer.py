
from collections import Counter
from constants import (
    CARE_ORDER, SIZE, HUM_ORDER, USER_LIGHT, MATCHING_TAGS,
    TYPE_BONUS, EASY_BONUS, RESULT_SET_SIZE,
    UNLOCK_FILTER_ORDER, UNLOCK_HINT_MAX, PLAIN_WORDS,
    LONG_ABSENCE_TIP_MESSAGE, render_unlock_tip,
)

LAUNCH_INDOOR_VALUES = {"indoor", "both"}  # current catalog; schema v2 recodes both -> indoor


def combine(answers, type_order):
    hc = {
        "user_light": None,
        "allowed_care_levels": ["easy", "moderate"],
        "allowed_water_needs": ["low", "medium", "high"],
        "long_absence_tip": False,
        "requires_non_toxic_cats": False,
        "requires_non_toxic_dogs": False,
        "requires_non_toxic_humans": False,
        "max_size": "large",
        "exclude_challenging": True,
        "indoor_only": True,
    }
    tw = {t: 0 for t in type_order}
    tags = {}
    hum = None
    light_id = None
    for a in answers:
        h = a["hard_constraints"]
        if "user_light" in h:
            hc["user_light"] = h["user_light"]
        if "allowed_care_levels" in h:
            hc["allowed_care_levels"] = [c for c in h["allowed_care_levels"] if c != "challenging"]
        if "allowed_water_needs" in h:
            hc["allowed_water_needs"] = [n for n in hc["allowed_water_needs"] if n in h["allowed_water_needs"]]
        if h.get("long_absence_tip"):
            hc["long_absence_tip"] = True
        for b in ("requires_non_toxic_cats", "requires_non_toxic_dogs", "requires_non_toxic_humans"):
            hc[b] = hc[b] or bool(h.get(b))
        if "max_size" in h and SIZE.index(h["max_size"]) < SIZE.index(hc["max_size"]):
            hc["max_size"] = h["max_size"]
        for k, v in a["type_weights"].items():
            tw[k] += v
        for k, v in a["tag_weights"].items():
            tags[k] = tags.get(k, 0) + v
        if a.get("profile") and "user_humidity" in a["profile"]:
            hum = a["profile"]["user_humidity"]
        if a["id"].startswith("a_light_"):
            light_id = a["id"]
    hc["provided_light"] = sorted(USER_LIGHT[light_id])
    rtype = max(type_order, key=lambda t: (tw[t], -type_order.index(t)))
    return hc, tw, tags, hum, rtype


def fail_reasons(p, hc, mode):
    """mode: production | projected

    production: all official fields, fail closed; outdoor-only excluded.
    projected: apply a filter when the plant has the field. water_need may be
    supplied on the record, or as _projected_water_need (mapped from sourced
    water_cadence text only — never invented). If water_need is missing in
    production, fail closed. In projected, a missing and unmapped water_need
    fails the travel filter only when the user is restricted (not 'any').
    Missing human_safety or space_class: treat as unknown in projected.
    Always exclude outdoor-only, challenging, unsourced pet_safety, and null care_level.
    """
    reasons = []
    io = p.get("indoor_outdoor")
    # Schema v2 launch records are indoor-only. Current snapshot still uses indoor|both|outdoor.
    if io not in LAUNCH_INDOOR_VALUES and io != "indoor":
        reasons.append("indoor_only")
    if io == "outdoor":
        if "indoor_only" not in reasons:
            reasons.append("indoor_only")

    lights = p.get("light") or []
    if not lights or not set(lights) & set(hc["provided_light"]):
        reasons.append("light")

    cl = p.get("care_level")
    if cl is None or cl == "challenging" or cl not in hc["allowed_care_levels"]:
        reasons.append("care_level")

    need = p.get("water_need") or p.get("_projected_water_need")
    allowed = hc.get("allowed_water_needs") or ["low", "medium", "high"]
    travel_is_restricted = set(allowed) != {"low", "medium", "high"}
    if need in ("low", "medium", "high"):
        if need not in allowed:
            reasons.append("travel")
    elif mode == "production":
        reasons.append("travel")
    elif travel_is_restricted:
        # Projected and unmapped: cannot certify a traveler's plant. Do not invent a level.
        reasons.append("travel")

    ps = p.get("pet_safety")
    def animal_ok(kind):
        return isinstance(ps, dict) and ps.get(kind) == "non_toxic"
    def animal_known(kind):
        return isinstance(ps, dict) and ps.get(kind) in ("toxic", "non_toxic")
    if not (animal_known("cats") and animal_known("dogs")):
        reasons.append("pets")
    elif hc["requires_non_toxic_cats"] and not animal_ok("cats"):
        reasons.append("pets")
    elif hc["requires_non_toxic_dogs"] and not animal_ok("dogs"):
        reasons.append("pets")

    if hc["requires_non_toxic_humans"]:
        hs = p.get("human_safety")
        if isinstance(hs, dict) and "humans" in hs:
            if hs.get("humans") != "non_toxic":
                reasons.append("kids")
        elif mode == "production":
            reasons.append("kids")
        # projected + missing field: treat as unknown; do not infer from pet_safety

    space = p.get("space_class")
    if space not in SIZE and mode == "projected":
        hmax = (p.get("mature_size") or {}).get("height_in_max")
        if not isinstance(hmax, (int, float)):
            space = None
        elif hmax <= 24:
            space = "small"
        elif hmax <= 48:
            space = "medium"
        else:
            space = "large"
        p = dict(p)
        p["_preview_space_class"] = space
    if space not in SIZE or SIZE.index(space) > SIZE.index(hc["max_size"]):
        reasons.append("space")
    return reasons, p


def soft_score(p, tags, rtype, hum, types):
    """Soft score ranks eligible plants only. It never excludes or re-admits.

    humidity_adjust is AIR humidity (plant.humidity vs user_humidity), not water_need.
    A plant that prefers two steps more humid air than the room (high vs low)
    scores -2. A drier-air plant in a more humid room is not penalized.
    water_need is not part of the soft score.
    """
    ptags = [t for t in (p.get("personality_tags") or []) if t in MATCHING_TAGS]
    s = sum(tags.get(t, 0) for t in ptags)
    type_tags = next(t for t in types if t["id"] == rtype)["plant_tags"]
    s += TYPE_BONUS * len(set(ptags) & set(type_tags))
    if hum is not None and p.get("humidity") in HUM_ORDER:
        d = HUM_ORDER[p["humidity"]] - HUM_ORDER[hum]
        s += 1 if d == 0 else (-2 if d >= 2 else 0)
    if p.get("care_level") == "easy":
        s += EASY_BONUS
    return s


def compute_unlock_hints(plants, hc, mode):
    """Non-safety only. Count plants whose only failing filter is that one.

    Called for tough_room_partial and tough_room_empty. Never includes
    pets, kids, or indoor_only. Omit zeros. Top UNLOCK_HINT_MAX by
    would_unlock, ties broken by UNLOCK_FILTER_ORDER.
    """
    hints = []
    for f in UNLOCK_FILTER_ORDER:
        n_unlock = sum(1 for raw in plants if fail_reasons(raw, hc, mode)[0] == [f])
        if n_unlock:
            hints.append({
                "filter": f,
                "would_unlock": n_unlock,
                "tip_plain_words": render_unlock_tip(f, n_unlock),
            })
    return sorted(hints, key=lambda h: (-h["would_unlock"], UNLOCK_FILTER_ORDER.index(h["filter"])))[:UNLOCK_HINT_MAX]


def compute_limiting_constraints(plants, hc, mode):
    """Hard filters (including safety) that excluded at least one catalog plant."""
    counts = Counter()
    for raw in plants:
        reasons, _ = fail_reasons(raw, hc, mode)
        for r in reasons:
            counts[r] += 1
    out = []
    for fid, n in counts.items():
        if n:
            out.append({
                "id": fid,
                "excluded_count": n,
                "plain_words": PLAIN_WORDS[fid],
            })
    out.sort(key=lambda x: (-x["excluded_count"], x["id"]))
    return out


def run(answer_ids, plants, mode, amap, types):
    type_order = [t["id"] for t in types]
    answers = [amap[i] for i in answer_ids]
    hc, tw, tags, hum, rtype = combine(answers, type_order)
    pool = []
    for raw in plants:
        reasons, p2 = fail_reasons(raw, hc, mode)
        if not reasons:
            pool.append(p2)
    n = len(pool)
    status = "ok" if n >= RESULT_SET_SIZE else ("tough_room_partial" if n else "tough_room_empty")

    def sort_key(p):
        score = soft_score(p, tags, rtype, hum, types)
        care_i = CARE_ORDER.get(p.get("care_level"), 99)
        hmax = (p.get("mature_size") or {}).get("height_in_max") or 10**9
        if status == "ok":
            return (-score, care_i, hmax, p["id"])
        return (care_i, hmax, p["id"])

    ranked = sorted(pool, key=sort_key)
    shown = [p["id"] for p in ranked[:RESULT_SET_SIZE]]
    if status in ("tough_room_partial", "tough_room_empty"):
        hints = compute_unlock_hints(plants, hc, mode)
    else:
        hints = []
    scores = {p["id"]: soft_score(p, tags, rtype, hum, types) for p in ranked}
    return {
        "result_type": rtype,
        "type_weights": tw,
        "combined_hard_constraints": hc,
        "eligible_count": n,
        "status": status,
        "top_plants": shown,
        "plants": shown,
        "scores": scores,
        "unlock_hints": hints,
        "limiting_constraints": compute_limiting_constraints(plants, hc, mode),
        "long_absence_tip": bool(hc.get("long_absence_tip")),
        "long_absence_tip_message": (
            LONG_ABSENCE_TIP_MESSAGE if hc.get("long_absence_tip") else None
        ),
        "mode": mode,
    }
