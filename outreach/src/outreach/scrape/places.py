from __future__ import annotations

import json
import time
from typing import Any, Iterator

import requests
from tenacity import (
    retry,
    retry_if_exception_type,
    stop_after_attempt,
    wait_exponential,
)

from outreach.settings import settings

TEXT_SEARCH_URL = "https://maps.googleapis.com/maps/api/place/textsearch/json"
PLACE_DETAILS_URL = "https://maps.googleapis.com/maps/api/place/details/json"

DETAIL_FIELDS = ",".join(
    [
        "place_id",
        "name",
        "formatted_phone_number",
        "international_phone_number",
        "website",
        "rating",
        "user_ratings_total",
        "formatted_address",
        "business_status",
        "types",
        "url",
    ]
)


class PlacesError(RuntimeError):
    pass


@retry(
    retry=retry_if_exception_type((requests.RequestException, PlacesError)),
    stop=stop_after_attempt(3),
    wait=wait_exponential(multiplier=1, min=1, max=8),
    reraise=True,
)
def _get(url: str, params: dict[str, Any]) -> dict[str, Any]:
    params = {**params, "key": settings.google_places_api_key}
    resp = requests.get(url, params=params, timeout=15)
    resp.raise_for_status()
    data = resp.json()
    status = data.get("status")
    # ZERO_RESULTS is fine — just empty. INVALID_REQUEST sometimes happens on
    # pagetoken-too-soon and resolves with a retry.
    if status not in {"OK", "ZERO_RESULTS"}:
        raise PlacesError(f"Places API status={status} msg={data.get('error_message')}")
    return data


def text_search(query: str, *, max_pages: int = 3) -> Iterator[dict[str, Any]]:
    """Yield Place stubs from a Text Search. ~20 results/page, up to 3 pages (60 results)."""
    params: dict[str, Any] = {"query": query}
    for page in range(max_pages):
        if page > 0:
            time.sleep(2)  # next_page_token needs ~2s to activate
        data = _get(TEXT_SEARCH_URL, params)
        for result in data.get("results", []):
            yield result
        token = data.get("next_page_token")
        if not token:
            return
        params = {"pagetoken": token}


def place_details(place_id: str) -> dict[str, Any]:
    cache = settings.data_dir / "places" / f"{place_id}.json"
    if cache.exists():
        return json.loads(cache.read_text())
    data = _get(PLACE_DETAILS_URL, {"place_id": place_id, "fields": DETAIL_FIELDS})
    result = data.get("result", {})
    cache.parent.mkdir(parents=True, exist_ok=True)
    cache.write_text(json.dumps(result, indent=2))
    return result
