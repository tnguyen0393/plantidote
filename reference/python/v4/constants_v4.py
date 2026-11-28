"""v4 constants. Imports v3.1 constants unchanged and adds v4-only knobs.

Nothing here changes a v3.1 safety constant: USER_LIGHT, SIZE, travel mapping,
pet/kid rules and indoor-only all come from v3-src unchanged.
"""
import sys
from pathlib import Path

V3 = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(V3))

from constants import *  # noqa: F401,F403  (v3.1, read-only)
from constants import TAG_VOCAB as V3_TAG_VOCAB, MATCHING_TAGS as V3_MATCHING_TAGS  # noqa: E402

# --- tags -------------------------------------------------------------------
# One new personality tag is PROPOSED (schema change for the Curator / plant
# schema v3). Until plants carry it, it simply scores 0.
NEW_TAGS_V4 = ["collector"]
TAG_VOCAB_V4 = list(V3_TAG_VOCAB) + NEW_TAGS_V4
MATCHING_TAGS_V4 = [t for t in TAG_VOCAB_V4 if t not in ("pet_friendly", "outdoor_gardener")]

# --- care level: one pool, labeled (no gate) -------------------------------
CARE_LEVELS_V4 = ["easy", "moderate", "challenging"]
CARE_ORDER_V4 = {v: i for i, v in enumerate(CARE_LEVELS_V4)}
# Missing or invalid care_level is a DATA ERROR: the plant is excluded from display
# (reason id "care_data"). It is not a gate and never becomes an unlock tip.
CARE_DATA_REASON = "care_data"
# Care appetite is a soft-score PROFILE signal from q_time (+1 step for an
# experienced grower from q_experience), never a filter.
CARE_APPETITE_BY_TIME = {"a_time_none": 0, "a_time_some": 0, "a_time_lots": 1, "a_time_all": 2}
EXPERIENCE_APPETITE_STEP = {"a_exp_new": 0, "a_exp_some": 0, "a_exp_fussy": 1, "a_exp_propagate": 1}
# care_fit by d = plant_level - appetite_level
CARE_FIT = {-2: 0, -1: 1, 0: 2, 1: -1, 2: -3}

CARE_LABELS = {
    "easy": {"label": "Easy care", "badge": "🟢",
             "copy": "Shrugs off a missed watering. Low drama, high chill."},
    "moderate": {"label": "Moderate care", "badge": "🟡",
                 "copy": "Likes a routine and a little attention. Not needy, just notices."},
    "challenging": {"label": "Challenging care", "badge": "🔴",
                    "copy": "A project plant. Gorgeous payoff, but it notices when you slack."},
}

# --- soft score -------------------------------------------------------------
TYPE_AFFINITY = 3            # v3 TYPE_BONUS was 2
# Generalist dampening: answer-tag points come from at most this many of a
# plant's matching tags (its best ones). Stops "has every tag" plants winning everywhere.
ANSWER_TAG_CAP = 2

# --- result set -------------------------------------------------------------
MAX_PER_FAMILY = 2           # diversity: at most 2 picks from one botanical family
# Diversity cap yields only to "fill to 5" from eligible plants; never pads.

# --- type activation (D1) ---------------------------------------------------
# Bloom Chaser and Plant Nerd are in the type set but stay inactive until
# each one's frequency-top-5 plant set has Jaccard overlap ≤ this threshold
# with EVERY other type in the 8-type set. Measured on a diagnostic full
# enumeration that treats all 8 as active. Production matching then uses
# the live flags; inactive type weights are routed to fallback_while_inactive.
ACTIVATION_METRIC = "signature_top5_jaccard"
ACTIVATION_THRESHOLD = 0.75
GATED_TYPES = ["bloom_chaser", "plant_nerd"]
FALLBACK_WHILE_INACTIVE = {
    "bloom_chaser": "sun_worshipper",
    "plant_nerd": "doting_parent",
}
