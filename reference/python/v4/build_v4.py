#!/usr/bin/env python3
"""Build v4 questions and types from v3.1 sources (v3 files are only read)."""
import json
from copy import deepcopy
from pathlib import Path

HERE = Path(__file__).resolve().parent
V3 = Path(__file__).resolve().parents[1]

q3 = json.loads((V3 / "questions.json").read_text())
t3 = json.loads((V3 / "types.json").read_text())

# ---------------------------------------------------------------- types
types = deepcopy(t3)
by = {t["id"]: t for t in types}
TAG_CHANGES = {
    # id: (new plant_tags, why)
    "sun_worshipper": (["sun_lover"], "flowering moves to The Bloom Chaser so the two types stop sharing picks"),
    "cozy_homebody": (["low_light_tolerant", "trailing"], "low_maintenance is on 24/30 plants and made Cozy a copy of Low-Key; trailing matches the character art"),
    "doting_parent": (["attention_lover", "humidity_lover"], "flowering moves to Bloom Chaser, lush stays with Jungle Romantic; misting-happy humidity lovers fit the mister in the art"),
}
for tid, (tags, why) in TAG_CHANGES.items():
    by[tid]["v3_plant_tags"] = by[tid]["plant_tags"]
    by[tid]["plant_tags"] = tags
    by[tid]["v4_change"] = why
for t in types:
    t["new_art_needed"] = False
    t["art_ruling"] = "Keep existing character art; name, one-liner and character are unchanged."

types.append({
    "id": "bloom_chaser",
    "name": "The Bloom Chaser",
    "emoji": "🌸",
    "blurb": "Leaves are nice. Flowers are the plot twist. You want a plant that throws a party.",
    "plant_tags": ["flowering"],
    "character": {
        "description": "A delighted person crouched nose-to-petal with a small flowering pot on a kitchen table, a few fallen petals like confetti, and a wall calendar with one day circled 'BLOOM DAY'.",
        "alt": "Delighted person leaning close to a small flowering pot on a table, petals scattered, a calendar with a circled bloom day.",
        "palette_hint": "rose pink, butter yellow, fresh leaf green",
    },
    "new_art_needed": True,
    "art_ruling": "New character art needed (new type). Same style brief as the six existing characters.",
})
types.append({
    "id": "plant_nerd",
    "name": "The Plant Nerd",
    "emoji": "🔬",
    "blurb": "Moisture meter, propagation jars, strong opinions about soil. You want a plant that's a project.",
    "plant_tags": ["collector", "attention_lover"],
    "character": {
        "description": "A focused person in reading glasses at a shelf crowded with propagation jars and hand-labeled pots, holding a tiny moisture meter to one leaf like a stethoscope.",
        "alt": "Focused person in glasses checking a plant with a moisture meter beside a shelf of propagation jars and labeled pots.",
        "palette_hint": "lab white, deep teal, amber glass",
    },
    "new_art_needed": True,
    "art_ruling": "New character art needed (new type). Same style brief as the six existing characters.",
})


from constants_v4 import FALLBACK_WHILE_INACTIVE, ACTIVATION_THRESHOLD, ACTIVATION_METRIC
for t in types:
    gated = t["id"] in FALLBACK_WHILE_INACTIVE
    t["live"] = not gated
    t["fallback_while_inactive"] = FALLBACK_WHILE_INACTIVE.get(t["id"])
    t["activation"] = (
        {
            "metric": ACTIVATION_METRIC,
            "threshold": ACTIVATION_THRESHOLD,
            "rule": "Goes live only when its frequency-top-5 plant set has Jaccard ≤ 0.75 with every other type in the 8-type set, measured on a diagnostic enumeration that treats all 8 as active.",
        } if gated else None
    )

# ---------------------------------------------------------------- questions
qs = deepcopy(q3)
amap = {a["id"]: a for q in qs for a in q["answers"]}
ANSWER_CHANGES = {
    # id: (type_weights, tag_weights or None = keep v3.1 tag weights)
    "a_wk_market": ({"bloom_chaser": 5, "sun_worshipper": 1}, {"flowering": 2, "sun_lover": 1}),
    "a_love_show": ({"bloom_chaser": 3, "jungle_romantic": 1, "sun_worshipper": 1}, {"statement_size": 1, "flowering": 1}),
    "a_place_sill": ({"sun_worshipper": 4, "bloom_chaser": 1}, None),
    "a_time_lots": ({"doting_parent": 2, "plant_nerd": 2}, None),
    "a_time_all": ({"doting_parent": 3, "plant_nerd": 1}, None),
    "a_time_none": ({"low_key_legend": 2}, None),
    "a_travel_weekly": ({"low_key_legend": 1}, None),
}
for aid, (tw, tg) in ANSWER_CHANGES.items():
    a = amap[aid]
    a["v3_type_weights"] = a["type_weights"]
    a["type_weights"] = tw
    if tg is not None:
        a["v3_tag_weights"] = a["tag_weights"]
        a["tag_weights"] = tg

# q_time is no longer a gate: drop allowed_care_levels, keep it as a soft
# care-appetite profile signal plus its personality weights.
APPETITE = {"a_time_none": "easy", "a_time_some": "easy", "a_time_lots": "moderate", "a_time_all": "challenging"}
for aid, lvl in APPETITE.items():
    a = amap[aid]
    a["v3_hard_constraints"] = a["hard_constraints"]
    a["hard_constraints"] = {}
    a["profile"] = {"care_appetite": lvl}
q_time = next(q for q in qs if q["id"] == "q_time")
q_time["constraint_dimension"] = "care_appetite"
q_time["v4_change"] = "No longer a hard filter. Sets care_appetite (soft score) and type weights."

q_exp = {
    "id": "q_experience",
    "constraint_dimension": "experience_profile",
    "v4_new": True,
    "prompt": "Your plant track record, no judgment:",
    "answers": [
        {
            "id": "a_exp_new", "label": "Clean slate. Zero plants, zero regrets.", "emoji": "🌱",
            "visual": {"description": "An empty, sunny shelf with one brand-new pot and its price sticker still on, waiting for a resident.",
                       "alt": "Empty sunny shelf with one new pot that still has its price sticker."},
            "hard_constraints": {}, "profile": {"plant_experience": "new"},
            "type_weights": {"doting_parent": 2}, "tag_weights": {"low_maintenance": 1},
        },
        {
            "id": "a_exp_some", "label": "A few wins. A few tiny funerals.", "emoji": "🪦",
            "visual": {"description": "A windowsill with two thriving pots and one empty pot holding a tiny cardboard headstone that reads 'Basil, gone too soon'.",
                       "alt": "Windowsill with two healthy plants and an empty pot with a tiny cardboard headstone."},
            "hard_constraints": {}, "profile": {"plant_experience": "some"},
            "type_weights": {"cozy_homebody": 1}, "tag_weights": {"forgiving_of_neglect": 1},
        },
        {
            "id": "a_exp_fussy", "label": "I kept a famously fussy one alive for a year. Ask me how.", "emoji": "🏅",
            "visual": {"description": "A proud, glossy patterned-leaf plant wearing a tiny gold medal ribbon, a care log notebook open beside it.",
                       "alt": "Healthy patterned-leaf plant with a tiny medal ribbon next to an open care-log notebook."},
            "hard_constraints": {}, "profile": {"plant_experience": "experienced"},
            "type_weights": {"plant_nerd": 4}, "tag_weights": {"attention_lover": 1, "collector": 1},
        },
        {
            "id": "a_exp_propagate", "label": "There are cuttings rooting in jars on every sill.", "emoji": "🧪",
            "visual": {"description": "A sunny sill lined with mismatched glass jars, each holding a cutting with fresh white roots, little masking-tape labels on each.",
                       "alt": "Row of glass jars on a windowsill, each with a rooting plant cutting and a handwritten label."},
            "hard_constraints": {}, "profile": {"plant_experience": "experienced"},
            "type_weights": {"plant_nerd": 5}, "tag_weights": {"collector": 2, "trailing": 1},
        },
    ],
}
idx = [q["id"] for q in qs].index("q_time") + 1
qs.insert(idx, q_exp)

(HERE / "types.v4.json").write_text(json.dumps(types, indent=2, ensure_ascii=False) + "\n")
(HERE / "questions.v4.json").write_text(json.dumps(qs, indent=2, ensure_ascii=False) + "\n")
print(len(types), "types;", len(qs), "questions;", len([a for q in qs for a in q["answers"]]), "answers")
