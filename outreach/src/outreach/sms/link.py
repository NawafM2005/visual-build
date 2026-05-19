from urllib.parse import quote


def sms_url(phone_e164: str, body: str) -> str:
    """Build an `sms:` deeplink that opens the system Messages app
    with recipient and body pre-filled. Works on iOS and Android."""
    return f"sms:{phone_e164}?body={quote(body)}"


def hyperlink_formula(phone_e164: str, body: str, label: str = "Send") -> str:
    """Google Sheets HYPERLINK formula. Tap the cell on mobile to open Messages."""
    url = sms_url(phone_e164, body)
    safe_url = url.replace('"', '""')
    safe_label = label.replace('"', '""')
    return f'=HYPERLINK("{safe_url}","{safe_label}")'
