#!/usr/bin/env python3
"""Enumerate every answer path and compute coverage, type distribution and variety.

Engines: 'v3' (v3.1 reference scorer, unchanged) and 'v4' (scorer_v4 with a cfg).
Eligibility is computed with the reference fail_reasons and cached per combined
hard-constraint key; ranking uses the reference soft_score / select_top. A random
sample of paths is re-run through the full reference run() to confirm 0 mismatches.
Reads plant data only.
"""
from __future__ import annotations

import itertools
import json
import random
import sys
from collections import Counter, defaultdict
from multiprocessing import Pool
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import scorer_v4 as s4  # noqa: E402
import scorer as s3  # noqa: E402  (v3-src via constants_v4 path insert)
from constants_v4 import RESULT_SET_SIZE as N  # noqa: E402

V3 = Path(__file__).resolve().parents[1]
HARD_DIMS = {"q_light", "q_time", "q_experience", "q_travel", "q_pets", "q_kids", "q_space"}

_G = {}


def _load(engine, catalog, cfg):
    if engine == "v3":
        Q = json.loads((V3 / "questions.json").read_text())
        T = json.loads((V3 / "types.json").read_text())
    else:
        Q = json.loads((HERE / "questions.v4.json").read_text())
        T = json.loads((HERE / "types.v4.json").read_text())
    A = {a["id"]: a for q in Q for a in q["answers"]}
    return Q, T, A


def _init(engine, catalog, cfg):
    Q, T, A = _load(engine, catalog, cfg)
    _G.clear()
    _G.update(engine=engine, catalog=catalog, cfg=cfg, Q=Q, T=T, A=A,
              order=[t["id"] for t in T], pool_cache={})


def _shown(path):
    e, P, T, A, order, cfg = _G["engine"], _G["catalog"], _G["T"], _G["A"], _G["order"], _G["cfg"]
    ans = [A[i] for i in path]
    if e == "v3":
        hc, tw, tags, hum, rtype = s3.combine(ans, order)
        pool = [p for p in P if not s3.fail_reasons(p, hc, "production")[0]]
        if len(pool) >= N:
            def k(p):
                sc = s3.soft_score(p, tags, rtype, hum, T)
                hmax = (p.get("mature_size") or {}).get("height_in_max") or 10**9
                return (-sc, s3.CARE_ORDER.get(p.get("care_level"), 99), hmax, p["id"])
            shown = [p["id"] for p in sorted(pool, key=k)[:N]]
        else:
            def k2(p):
                hmax = (p.get("mature_size") or {}).get("height_in_max") or 10**9
                return (s3.CARE_ORDER.get(p.get("care_level"), 99), hmax, p["id"])
            shown = [p["id"] for p in sorted(pool, key=k2)]
        return rtype, len(pool), shown, []
    hc, tw, tags, hum, rtype, _raw, _routes = s4.combine(ans, T, cfg)
    key = tuple(i for i in path if i.split("_")[1] in ("light", "travel", "pets", "kids", "space"))
    cache = _G.setdefault("pool_cache", {})
    if key not in cache:
        cache[key] = [p for p in P if not s4.fail_reasons(p, hc, "production")[0]]
    pool = cache[key]
    relaxed = []
    if len(pool) >= N:
        sc = {p["id"]: s4.soft_score(p, tags, rtype, hum, T, hc, cfg) for p in pool}
        ranked = sorted(pool, key=lambda p: s4.rank_key_ok(p, sc[p["id"]], hc, cfg, rtype))
        sp, rl = s4.select_top(ranked, cfg)
        relaxed = [2] if rl else []
        shown = [p["id"] for p in sp]
    else:
        shown = [p["id"] for p in sorted(pool, key=lambda p: s4.rank_key_tough(p, hc, cfg))]
    _G["last_appetite"] = hc["care_appetite"]
    return rtype, len(pool), shown, relaxed


def _work(chunk):
    """chunk: list of paths. Returns partial aggregates."""
    per_type_b = defaultdict(Counter)
    appear = defaultdict(Counter)
    appear_choice = defaultdict(Counter)
    choice_n = Counter()
    small_pool = Counter()
    relaxed_ct = Counter()
    ch_shown = Counter()
    care = {p["id"]: p.get("care_level") for p in _G["catalog"]}
    care_mix = Counter()      # care level of every shown pick
    easy_app_ch = Counter()   # appetite-easy paths: shown picks by level
    for path in chunk:
        rtype, n, shown, relaxed = _shown(path)
        b = "ge5" if n >= N else ("from1to4" if n else "zero")
        per_type_b[rtype][b] += 1
        for pid in shown:
            appear[rtype][pid] += 1
        if n <= N + 2:
            small_pool[rtype] += 1
        if n > N:
            choice_n[rtype] += 1
            for pid in shown:
                appear_choice[rtype][pid] += 1
        for r in relaxed:
            relaxed_ct[r] += 1
        k = sum(1 for pid in shown if care.get(pid) == "challenging")
        ch_shown[k] += 1
        for pid in shown:
            care_mix[care.get(pid)] += 1
            if _G["engine"] == "v4" and _G.get("last_appetite") == "easy":
                easy_app_ch[care.get(pid)] += 1
    return dict(per_type_b), dict(appear), dict(relaxed_ct), dict(ch_shown), dict(care_mix), dict(easy_app_ch), dict(appear_choice), dict(choice_n), dict(small_pool)


def all_paths(Q):
    return list(itertools.product(*[[a["id"] for a in q["answers"]] for q in Q]))


def enumerate_all(engine, catalog, cfg=None, procs=8, sample=400, seed=7):
    cfg = cfg or s4.DEFAULT_CFG
    Q, T, A = _load(engine, catalog, cfg)
    paths = all_paths(Q)
    size = 4000
    chunks = [paths[i:i + size] for i in range(0, len(paths), size)]
    with Pool(procs, initializer=_init, initargs=(engine, catalog, cfg)) as pool:
        parts = pool.map(_work, chunks)
    per_type_b = defaultdict(Counter)
    appear = defaultdict(Counter)
    relaxed = Counter()
    chs = Counter()
    cmix, eapp = Counter(), Counter()
    apc, chn = defaultdict(Counter), Counter()
    spl = Counter()
    for a, b, c, d, e5, f6, g7, h8, i9 in parts:
        spl.update(i9)
        for t, cn in g7.items():
            apc[t].update(cn)
        chn.update(h8)
        cmix.update(e5)
        eapp.update(f6)
        for t, cn in a.items():
            per_type_b[t].update(cn)
        for t, cn in b.items():
            appear[t].update(cn)
        relaxed.update(c)
        chs.update(d)
    # cross-check a sample against the full reference run()
    _init(engine, catalog, cfg)
    rnd = random.Random(seed)
    mism = 0
    for path in rnd.sample(paths, sample):
        rtype, n, shown, _ = _shown(path)
        if engine == "v3":
            r = s3.run(list(path), catalog, "production", A, T)
        else:
            r = s4.run(list(path), catalog, "production", A, T, cfg)
        if (r["result_type"], r["eligible_count"], r["plants"]) != (rtype, n, shown):
            mism += 1
    m = metrics(engine, T, catalog, len(paths), per_type_b, appear, relaxed, chs, sample, mism)
    names = {p["id"]: p.get("common_name", p["id"]) for p in catalog}
    for t in [tt["id"] for tt in T]:
        n = chn.get(t, 0)
        top = sorted(apc.get(t, Counter()).items(), key=lambda kv: (-kv[1], kv[0]))
        m["per_type"][t]["choice_paths"] = n
        tn = m["per_type"][t]["coverage"]["paths"]
        m["per_type"][t]["pct_paths_with_7_or_fewer_eligible"] = round(100 * spl.get(t, 0) / tn, 2) if tn else None
        m["per_type"][t]["choice_paths_max_share_plant"] = ({"id": top[0][0], "name": names.get(top[0][0]), "pct": round(100 * top[0][1] / n, 2)} if top and n else None)
    tot = sum(cmix.values())
    m["care_mix_of_shown_picks_pct"] = {str(k): round(100 * v / tot, 2) for k, v in sorted(cmix.items(), key=lambda kv: str(kv[0]))}
    et = sum(eapp.values())
    m["easy_appetite_paths_care_mix_pct"] = {str(k): round(100 * v / et, 2) for k, v in sorted(eapp.items(), key=lambda kv: str(kv[0]))} if et else {}
    return m


def jaccard(a, b):
    a, b = set(a), set(b)
    return round(len(a & b) / len(a | b), 3) if a | b else None


def metrics(engine, T, catalog, total, per_type_b, appear, relaxed, chs, sample, mism):
    order = [t["id"] for t in T]
    names = {p["id"]: p.get("common_name", p["id"]) for p in catalog}
    overall = Counter()
    for t in order:
        overall.update(per_type_b.get(t, Counter()))

    def blk(c):
        n = sum(c[k] for k in ("ge5", "from1to4", "zero"))
        return {"paths": n, "ge5": c["ge5"], "from1to4": c["from1to4"], "zero": c["zero"],
                "pct_ge5": round(100 * c["ge5"] / n, 2) if n else None,
                "pct_from1to4": round(100 * c["from1to4"] / n, 2) if n else None,
                "pct_zero": round(100 * c["zero"] / n, 2) if n else None}

    per_type = {}
    sig = {}
    for t in order:
        c = per_type_b.get(t, Counter())
        n = sum(c.values())
        ap = appear.get(t, Counter())
        top = sorted(ap.items(), key=lambda kv: (-kv[1], kv[0]))
        sig[t] = [pid for pid, _ in top[:5]]
        per_type[t] = {
            "coverage": blk(c),
            "share_of_all_paths_pct": round(100 * n / total, 2),
            "distinct_plants_shown": len(ap),
            "max_share_plant": ({"id": top[0][0], "name": names.get(top[0][0]), "pct": round(100 * top[0][1] / n, 2)} if top and n else None),
            "top5_by_frequency": [{"id": pid, "name": names.get(pid), "pct": round(100 * v / n, 2)} for pid, v in top[:5]],
        }
    jac = {}
    vals = []
    for i, a in enumerate(order):
        for b in order[i + 1:]:
            j = jaccard(sig[a], sig[b])
            jac[f"{a}|{b}"] = j
            if j is not None:
                vals.append(j)
    wj = {}
    wvals = []
    dist = {}
    for t in order:
        ap = appear.get(t, Counter())
        tot_t = sum(ap.values())
        dist[t] = {k: v / tot_t for k, v in ap.items()} if tot_t else {}
    for i, a in enumerate(order):
        for b in order[i + 1:]:
            keys = set(dist[a]) | set(dist[b])
            num = sum(min(dist[a].get(k, 0), dist[b].get(k, 0)) for k in keys)
            den = sum(max(dist[a].get(k, 0), dist[b].get(k, 0)) for k in keys)
            v = round(num / den, 3) if den else None
            wj[f"{a}|{b}"] = v
            if v is not None:
                wvals.append(v)
    shown_any = set().union(*[set(appear.get(t, {})) for t in order]) if order else set()
    never = sorted(p["id"] for p in catalog if p["id"] not in shown_any)
    all_ap = Counter()
    for t in order:
        all_ap.update(appear.get(t, Counter()))
    gtop = sorted(all_ap.items(), key=lambda kv: (-kv[1], kv[0]))[:5]
    return {
        "engine": engine,
        "catalog_size": len(catalog),
        "paths": total,
        "overall": blk(overall),
        "per_type": per_type,
        "signature_top5_jaccard": jac,
        "mean_pairwise_jaccard": round(sum(vals) / len(vals), 3) if vals else None,
        "max_pairwise_jaccard": max(vals) if vals else None,
        "weighted_jaccard": wj,
        "mean_weighted_jaccard": round(sum(wvals) / len(wvals), 3) if wvals else None,
        "max_weighted_jaccard": max(wvals) if wvals else None,
        "never_shown": never,
        "never_shown_count": len(never),
        "appearances_overall": {pid: all_ap.get(pid, 0) for pid in sorted(p["id"] for p in catalog)},
        "most_shown_overall": [{"id": pid, "name": names.get(pid), "pct_of_paths": round(100 * v / total, 2)} for pid, v in gtop],
        "family_cap_relaxed_paths": {str(k): v for k, v in sorted(relaxed.items())},
        "challenging_picks_per_path": {str(k): v for k, v in sorted(chs.items())},
        "pct_paths_with_any_challenging": round(100 * sum(v for k, v in chs.items() if k) / total, 2),
        "crosscheck": {"sampled_paths": sample, "mismatches_vs_reference_run": mism},
    }
