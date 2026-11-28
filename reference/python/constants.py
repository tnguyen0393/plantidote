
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

# Non-safety unlock hint order. pets, kids, and indoor_only are never hints.
UNLOCK_FILTER_ORDER = ["light", "care_level", "travel", "space"]
UNLOCK_HINT_MAX = 2
CHECK_BACK_LINE = "Check back — we're adding plants."
LONG_ABSENCE_TIP_MESSAGE = (
    "You'll be gone a while. Even a low-water plant will do better with a self-watering pot or a sitter."
)
PLAIN_WORDS = {
    "light": "your place doesn't get much light",
    "care_level": "you're looking for something very low-maintenance",
    "travel": "you're away from home a lot",
    "space": "you're working with a small space",
    "pets": "you have a pet who might nibble",
    "kids": "kids (including visitors) might be around the plants",
    "indoor_only": "we're matching indoor houseplants only",
}
# Number agreement: n == 1 → singular, otherwise plural.
UNLOCK_TIP_TEMPLATES = {
    "light": {
        "singular": "A grow light or a brighter spot would open up {would_unlock} plant that already meets your other must-haves.",
        "plural": "A grow light or a brighter spot would open up {would_unlock} plants that already meet your other must-haves.",
    },
    "care_level": {
        "singular": "A little more weekly care time would open up {would_unlock} plant that already meets your other must-haves.",
        "plural": "A little more weekly care time would open up {would_unlock} plants that already meet your other must-haves.",
    },
    "travel": {
        "singular": "A self-watering pot would open up {would_unlock} plant that already meets your other must-haves.",
        "plural": "A self-watering pot would open up {would_unlock} plants that already meet your other must-haves.",
    },
    "space": {
        "singular": "A bit more room would open up {would_unlock} plant that already meets your other must-haves.",
        "plural": "A bit more room would open up {would_unlock} plants that already meet your other must-haves.",
    },
}
# Count-bearing fragments used in Tough room! notes (eligible_count).
ELIGIBLE_COUNT_TEMPLATES = {
    "only_n_handle_setup": {
        "singular": "Only {eligible_count} plant on our list can safely handle this setup",
        "plural": "Only {eligible_count} plants on our list can safely handle this setup",
    },
    "we_found_n_keep_up": {
        "singular": "We found {eligible_count} plant that can safely keep up with how often you're away.",
        "plural": "We found {eligible_count} plants that can safely keep up with how often you're away.",
    },
    "only_n_pet_friendly": {
        "singular": "Only {eligible_count} plant is safely pet-friendly for this home, and we're not going to pad the list.",
        "plural": "Only {eligible_count} plants are safely pet-friendly for this home, and we're not going to pad the list.",
    },
}


def number_form(n):
    """Selection rule: n == 1 → singular, otherwise plural."""
    return "singular" if n == 1 else "plural"


def render_template(forms, n, **kwargs):
    """Render a {singular, plural} template pair using the count n."""
    return forms[number_form(n)].format(**kwargs)


def render_unlock_tip(filter_id, would_unlock):
    return render_template(
        UNLOCK_TIP_TEMPLATES[filter_id], would_unlock, would_unlock=would_unlock
    )
