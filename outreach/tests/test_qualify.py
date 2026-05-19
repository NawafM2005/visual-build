from outreach.scrape.qualify import normalize_phone, qualify

ALLOWED = ["roofing_contractor", "general_contractor"]
CHAINS = ["home depot", "lowes"]


def _place(**overrides):
    base = {
        "name": "Acme Roofing",
        "business_status": "OPERATIONAL",
        "types": ["roofing_contractor"],
        "user_ratings_total": 42,
        "international_phone_number": "+1 416-555-0100",
    }
    base.update(overrides)
    return base


def test_normalize_phone_canada():
    assert normalize_phone("416-555-0100") == "+14165550100"
    assert normalize_phone("+1 (416) 555-0100") == "+14165550100"


def test_normalize_phone_invalid():
    assert normalize_phone("") == ""
    assert normalize_phone("abc") == ""


def test_qualified_happy_path():
    q = qualify(_place(), allowed_types=ALLOWED, chain_blacklist=CHAINS, min_review_count=5)
    assert q.qualified
    assert q.phone_e164 == "+14165550100"


def test_rejected_chain():
    q = qualify(
        _place(name="Home Depot Brampton"),
        allowed_types=ALLOWED,
        chain_blacklist=CHAINS,
        min_review_count=5,
    )
    assert not q.qualified
    assert "chain" in q.reason


def test_rejected_low_reviews():
    q = qualify(
        _place(user_ratings_total=2),
        allowed_types=ALLOWED,
        chain_blacklist=CHAINS,
        min_review_count=5,
    )
    assert not q.qualified
    assert "reviews" in q.reason


def test_rejected_wrong_type():
    q = qualify(
        _place(types=["restaurant"]),
        allowed_types=ALLOWED,
        chain_blacklist=CHAINS,
        min_review_count=5,
    )
    assert not q.qualified


def test_rejected_no_phone():
    p = _place()
    p.pop("international_phone_number")
    p["formatted_phone_number"] = None
    q = qualify(p, allowed_types=ALLOWED, chain_blacklist=CHAINS, min_review_count=5)
    assert not q.qualified
    assert "phone" in q.reason


def test_rejected_closed_business():
    q = qualify(
        _place(business_status="CLOSED_PERMANENTLY"),
        allowed_types=ALLOWED,
        chain_blacklist=CHAINS,
        min_review_count=5,
    )
    assert not q.qualified
