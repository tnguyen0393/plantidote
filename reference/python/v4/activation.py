"""D1 activation rule for Bloom Chaser and Plant Nerd.

A gated type goes live only when, on a diagnostic full enumeration that treats
all 8 types as active, the Jaccard of its frequency-top-5 plant set with every
other type in the 8-type set is ≤ ACTIVATION_THRESHOLD (0.75).

Jaccard(A, B) = |A ∩ B| / |A ∪ B| of the two 5-id sets. Ties in frequency are
broken by plant id (the same rule enumerate_v4 uses).

Production matching reads result_types[].live. While a gated type is inactive,
every point of type weight it received is added to fallback_while_inactive
(Bloom Chaser → Sun Worshipper, Plant Nerd → Helicopter Plant Parent) and the
inactive type is removed from the argmax. Types can go live independently once
each meets the bar against every other type, including the other gated type.

This module is pure: it does not run the catalog. Feed it the signature sets
(or the per-type appearance counters from a diagnostic run).
"""
from __future__ import annotations

from constants_v4 import ACTIVATION_THRESHOLD, ACTIVATION_METRIC, GATED_TYPES, FALLBACK_WHILE_INACTIVE


def jaccard(a, b):
    a, b = set(a), set(b)
    if not (a or b):
        return None
    return round(len(a & b) / len(a | b), 3)


def signature_top5(appear_counter):
    """appear_counter: plant_id -> number of paths on which it was shown."""
    return [pid for pid, _ in sorted(appear_counter.items(), key=lambda kv: (-kv[1], kv[0]))[:5]]


def pairwise_jaccard(signatures):
    """signatures: type_id -> list of plant ids (length 5)."""
    ids = list(signatures)
    out = {}
    for i, a in enumerate(ids):
        for b in ids[i + 1:]:
            out[f"{a}|{b}"] = jaccard(signatures[a], signatures[b])
    return out


def evaluate(signatures, threshold=ACTIVATION_THRESHOLD, gated=None):
    """Return live/not-live for each gated type, with the blocking pairs.

    signatures must come from a diagnostic run (all 8 treated as active).
    """
    gated = list(gated or GATED_TYPES)
    all_ids = list(signatures)
    pairs = pairwise_jaccard(signatures)
    def pair_key(a, b):
        return f"{a}|{b}" if f"{a}|{b}" in pairs else f"{b}|{a}"

    types = {}
    for tid in gated:
        vs = {}
        blocking = []
        for other in all_ids:
            if other == tid:
                continue
            j = pairs[pair_key(tid, other)]
            vs[other] = j
            if j is None or j > threshold:
                blocking.append({"other": other, "jaccard": j})
        types[tid] = {
            "id": tid,
            "meets_rule": not blocking,
            "live_if_applied": not blocking,
            "fallback_while_inactive": FALLBACK_WHILE_INACTIVE[tid],
            "jaccard_vs_every_other_type": vs,
            "blocking_pairs": blocking,
            "max_jaccard": max((v for v in vs.values() if v is not None), default=None),
        }
    return {
        "metric": ACTIVATION_METRIC,
        "threshold": threshold,
        "rule": (
            "A gated type goes live only when its frequency-top-5 plant set has "
            f"Jaccard overlap ≤ {threshold} with every other type in the 8-type set, "
            "measured on a diagnostic full enumeration that treats all 8 types as active. "
            "While inactive, its type weights are added to fallback_while_inactive and "
            "it is excluded from result_type argmax."
        ),
        "types": types,
        "pairwise_jaccard": pairs,
    }


def live_ids(types, cfg=None):
    if cfg and cfg.get("force_all_live"):
        return [t["id"] for t in types]
    return [t["id"] for t in types if t.get("live", True)]


def apply_routing(type_weights, types, cfg=None):
    """Return (weights_after_routing, weights_raw, result_type, routes).

    routes maps each inactive type that had its weights moved to its fallback.
    result_type is argmax among live types; ties go to earliest in types array order.
    """
    raw = dict(type_weights)
    tw = dict(type_weights)
    order = [t["id"] for t in types]
    live = live_ids(types, cfg)
    routes = {}
    if not (cfg and cfg.get("force_all_live")):
        by = {t["id"]: t for t in types}
        for tid in order:
            if tid in live:
                continue
            dest = by[tid].get("fallback_while_inactive") or FALLBACK_WHILE_INACTIVE.get(tid)
            if dest is None:
                tw[tid] = 0
                continue
            tw[dest] = tw.get(dest, 0) + tw.get(tid, 0)
            tw[tid] = 0
            routes[tid] = dest
    rtype = max(live, key=lambda t: (tw.get(t, 0), -order.index(t)))
    return tw, raw, rtype, routes
