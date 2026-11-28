#!/usr/bin/env python3
"""Re-evaluate the D1 activation rule on the current plants.json (read-only).

Runs a diagnostic full enumeration with all 8 types treated as active, then
prints whether Bloom Chaser and Plant Nerd now meet the ≤0.75 top-5 Jaccard
bar. Does not flip result_types[].live — that stays a spec edit after the
bar is met.
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import enumerate_v4 as e  # noqa: E402
import scorer_v4 as s4  # noqa: E402
from activation import evaluate  # noqa: E402

def main():
    plants = json.loads((Path(__file__).resolve().parent / "catalog_snapshot.json").read_text())
    cfg = dict(s4.DEFAULT_CFG, force_all_live=True)
    t = time.time()
    m = e.enumerate_all("v4", plants, cfg, sample=200)
    signatures = {tid: [x["id"] for x in v["top5_by_frequency"]] for tid, v in m["per_type"].items()}
    ev = evaluate(signatures)
    print(f"diagnostic enumeration: {m['paths']} paths in {round(time.time()-t)}s; crosscheck {m['crosscheck']}")
    print(ev["rule"])
    for tid, info in ev["types"].items():
        verdict = "LIVE (bar met)" if info["meets_rule"] else "INACTIVE"
        print(f"  {tid}: {verdict}; max Jaccard={info['max_jaccard']}; fallback={info['fallback_while_inactive']}")
        if info["blocking_pairs"]:
            print("    blocking:", ", ".join(f"{b['other']}={b['jaccard']}" for b in info["blocking_pairs"]))
    print("Signatures:")
    for tid, sig in signatures.items():
        print(f"  {tid}: {sig}")
    return ev

if __name__ == "__main__":
    main()
