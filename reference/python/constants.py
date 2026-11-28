
LIGHT_TOKENS = ["low", "medium", "bright_indirect", "partial_shade", "full_sun"]
CARE_LEVELS = ["easy", "moderate", "challenging"]
CARE_ORDER = {v: i for i, v in enumerate(CARE_LEVELS)}
SIZE = ["small", "medium", "large"]
HUM = ["low", "average", "high"]
HUM_ORDER = {v: i for i, v in enumerate(HUM)}
TOX = ["toxic", "non_toxic"]
TAG_VOCAB = [
    "low_maintenance", "forgiving_of_neglect", "low_light_tolerant", "sun_lover",
    "humidity_lover", "pet_friendly", "statement_size", "compact", "outdoor_gardener",
    "trailing", "flowering", "lush", "sculptural", "attention_lover",
]
MATCHING_TAGS = [t for t in TAG_VOCAB if t not in ("pet_friendly", "outdoor_gardener")]
# Launch is indoor-only. A sunny-window user can also place a plant further into the room.
USER_LIGHT = {
    "a_light_cave": {"low"},
    "a_light_soft": {"low", "medium", "partial_shade"},
    "a_light_bright": {"low", "medium", "bright_indirect", "partial_shade"},
    "a_light_direct": set(LIGHT_TOKENS),
}
TYPE_BONUS = 2
EASY_BONUS = 2
RESULT_SET_SIZE = 5
SHARE_CARD_PICK_NAMES = 3
# SPDX-like ids and the display strings Wikimedia Commons / the Curator already use.
LICENSE_ALLOWLIST = [
    "CC0-1.0", "CC0 1.0", "CC0",
    "public-domain", "Public domain", "Public domain (PD-self)", "PD-self", "PDM", "CC-PDDC",
    "CC-BY-4.0", "CC BY 4.0", "CC-BY-3.0", "CC BY 3.0", "CC-BY-2.0", "CC BY 2.0",
    "CC-BY-SA-4.0", "CC BY-SA 4.0", "CC-BY-SA-3.0", "CC BY-SA 3.0", "CC-BY-SA-2.0", "CC BY-SA 2.0",
]
LICENSE_EXCLUDED = [
    "CC-BY-NC-4.0", "CC BY-NC 4.0", "CC-BY-NC-3.0", "CC BY-NC 3.0", "CC-BY-NC-2.0", "CC BY-NC 2.0",
    "CC-BY-NC-SA-4.0", "CC BY-NC-SA 4.0", "CC-BY-NC-SA-3.0", "CC BY-NC-SA 3.0", "CC-BY-NC-SA-2.0", "CC BY-NC-SA 2.0",
    "CC-BY-ND-4.0", "CC BY-ND 4.0", "CC-BY-ND-3.0", "CC BY-ND 3.0", "CC-BY-ND-2.0", "CC BY-ND 2.0",
    "CC-BY-NC-ND-4.0", "CC BY-NC-ND 4.0", "CC-BY-NC-ND-3.0", "CC BY-NC-ND 3.0", "CC-BY-NC-ND-2.0", "CC BY-NC-ND 2.0",
]
