#!/usr/bin/env python3
"""Synthetic challenging fixtures and a tag-audit what-if overlay.

SYNTHETIC: fixtures_challenging.json records are test-only, fictional ids
(synthetic-*). They are NOT plant data and must never ship. Safety values are
chosen to exercise filters, not asserted as facts about any real species.

tag_audit_overlay.json is a WHAT-IF of personality_tags additions the Curator
could review. Unverified; personality tags are the Curator's call.
"""
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent

def fx(id_, family, light, care, water, cats, dogs, humans, space, h, hum, tags):
    return {
        "id": id_, "common_name": id_.replace("synthetic-", "Synthetic ").replace("-", " "),
        "scientific_name": "Synthetica fixture", "family": family, "indoor_outdoor": "indoor",
        "light": light, "care_level": care, "water_need": water,
        "pet_safety": {"cats": cats, "dogs": dogs, "toxic_principles": None, "clinical_signs": None},
        "human_safety": {"humans": humans, "notes": "SYNTHETIC TEST FIXTURE"},
        "space_class": space, "mature_size": {"height_in_max": h}, "humidity": hum,
        "personality_tags": tags, "synthetic": True,
    }

challenging = [
    # calathea-like: pet/kid safe, high humidity, fussy
    fx("synthetic-ch-pattern-prayer", "Marantaceae", ["bright_indirect", "medium"], "challenging", "high", "non_toxic", "non_toxic", "non_toxic", "small", 24, "high", ["humidity_lover", "attention_lover", "collector", "pet_friendly"]),
    # orchid-like: flowering, pet/kid safe, medium water
    fx("synthetic-ch-moth-bloom", "Orchidaceae", ["bright_indirect"], "challenging", "medium", "non_toxic", "non_toxic", "non_toxic", "small", 18, "average", ["flowering", "attention_lover", "collector", "compact", "pet_friendly"]),
    # alocasia-like: toxic, statement, lush
    fx("synthetic-ch-elephant-ear", "Araceae", ["bright_indirect"], "challenging", "high", "toxic", "toxic", "toxic", "medium", 48, "high", ["lush", "statement_size", "humidity_lover", "collector"]),
    # flytrap-like: full sun, high water, small, safe
    fx("synthetic-ch-snap-trap", "Droseraceae", ["full_sun"], "challenging", "high", "non_toxic", "non_toxic", "non_toxic", "small", 6, "high", ["sun_lover", "collector", "compact", "pet_friendly"]),
    # maidenhair-like: low-ish light, fussy humidity
    fx("synthetic-ch-lace-fern", "Pteridaceae", ["medium", "low"], "challenging", "high", "non_toxic", "non_toxic", "non_toxic", "small", 18, "high", ["humidity_lover", "lush", "attention_lover", "pet_friendly"]),
    # string-of-pearls-like: trailing, toxic, low water
    fx("synthetic-ch-bead-vine", "Asteraceae", ["bright_indirect", "partial_shade"], "challenging", "low", "toxic", "toxic", "toxic", "small", 24, "low", ["trailing", "sculptural", "collector"]),
]
missing_care = fx("synthetic-missing-care", "Begoniaceae", ["bright_indirect", "low"], None, "low", "non_toxic", "non_toxic", "non_toxic", "small", 12, "average", ["compact", "low_light_tolerant", "pet_friendly"])
(HERE / "fixtures_challenging.json").write_text(json.dumps(challenging + [missing_care], indent=2) + "\n")

# Tag-audit what-if: additions only. Unverified.
overlay = {
    "haworthiopsis-attenuata": ["sculptural"],
    "haworthia-retusa": ["sculptural"],
    "pearl-plant": ["sculptural"],
    "aloe-vera": ["sculptural"],
    "snake-plant": ["sculptural"],
    "zz-plant": ["sculptural"],
    "jade-plant": ["sculptural"],
    "chinese-money-plant": ["sculptural", "collector"],
    "pothos": ["trailing"],
    "heartleaf-philodendron": ["trailing"],
    "spider-plant": ["trailing", "low_maintenance"],
    "christmas-cactus": ["trailing"],
    "peace-lily": ["flowering", "lush"],
    "african-violet": ["flowering", "attention_lover"],
    "boston-fern": ["lush", "attention_lover"],
    "monstera": ["lush"],
    "money-tree": ["lush"],
    "parlor-palm": ["lush"],
    "fiddle-leaf-fig": ["attention_lover", "lush"],
    "prayer-plant": ["collector", "attention_lover"],
    "peacock-plant": ["collector", "attention_lover", "lush"],
    "watermelon-peperomia": ["collector"],
}
(HERE / "tag_audit_overlay.json").write_text(json.dumps({
    "status": "WHAT-IF ONLY. Unverified proposals for Plant Data Curator review. Not plant data.",
    "add_personality_tags": overlay}, indent=2) + "\n")
print(len(challenging), "challenging +1 missing-care fixture;", len(overlay), "overlay rows")
