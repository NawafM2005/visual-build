from outreach.sms.link import hyperlink_formula, sms_url


def test_sms_url_encodes_body():
    url = sms_url("+14165550100", "Hi & welcome, friend!")
    assert url.startswith("sms:+14165550100?body=")
    assert "%20" in url  # space
    assert "%26" in url  # ampersand
    assert "&" not in url.split("?body=", 1)[1]  # no unencoded & in body


def test_sms_url_preserves_phone():
    url = sms_url("+14165550100", "x")
    assert url.startswith("sms:+14165550100?")


def test_hyperlink_formula_shape():
    f = hyperlink_formula("+14165550100", "Hello", label="Send")
    assert f.startswith('=HYPERLINK("sms:+14165550100?body=')
    assert f.endswith('","Send")')


def test_hyperlink_escapes_quotes_in_body():
    f = hyperlink_formula("+14165550100", 'He said "hi"')
    # body is URL-encoded so " becomes %22, no raw quotes leak into the formula body
    assert '"hi"' not in f
    assert "%22" in f
