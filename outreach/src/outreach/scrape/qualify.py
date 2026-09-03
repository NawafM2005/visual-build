from __future__ import annotations

from dataclasses import dataclass
from typing import Any

import phonenumbers


@dataclass
class Qualification:
    qualified: bool
    reason: str
    phone_e164: str = ""


def normalize_phone(raw: str | None) -> str:
    if not raw:
        return ""
    try:
        parsed = phonenumbers.parse(raw, "CA")
    except phonenumbers.NumberParseException:
        return ""
    if not phonenumbers.is_valid_number(parsed):
        return ""
    return phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.E164)


def qualify(
    place: dict[str, Any],
    *,
    allowed_types: list[str],
    chain_blacklist: list[str],
    min_review_count: int,
) -> Qualification:
    name = (place.get("name") or "").strip()
    if not name:
        return Qualification(False, "missing name")

    lname = name.lower()
    for chain in chain_blacklist:
        if chain.lower() in lname:
            return Qualification(False, f"chain blacklist match: {chain}")

    if place.get("business_status") and place["business_status"] != "OPERATIONAL":
        return Qualification(False, f"business_status={place['business_status']}")

    types = set(place.get("types") or [])
    if allowed_types and not types.intersection(allowed_types):
        return Qualification(False, f"no matching types (got {sorted(types)[:3]})")

    review_count = int(place.get("user_ratings_total") or 0)
    if review_count < min_review_count:
        return Qualification(False, f"only {review_count} reviews")

    phone = normalize_phone(
        place.get("international_phone_number") or place.get("formatted_phone_number")
    )
    if not phone:
        return Qualification(False, "no valid phone number")
    if not phone.startswith("+1"):
        return Qualification(False, f"non-NANP phone {phone}")

    return Qualification(True, "ok", phone_e164=phone)
