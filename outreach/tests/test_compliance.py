from outreach.sms.compliance import apply_footer, casl_footer


def test_apply_footer_appends_once():
    body = "Hello there"
    with_footer = apply_footer(body)
    assert "Reply STOP to opt out" in with_footer
    assert apply_footer(with_footer) == with_footer


def test_footer_contains_sender_name():
    assert "VisualBuild" in casl_footer()


def test_footer_trims_trailing_whitespace():
    assert apply_footer("Hi   ").startswith("Hi —")
