from outreach.settings import settings

_FOOTER_TEMPLATE = " — {sender}. Reply STOP to opt out."


def casl_footer() -> str:
    return _FOOTER_TEMPLATE.format(sender=settings.sender_name)


def apply_footer(body: str) -> str:
    body = body.rstrip()
    footer = casl_footer()
    if footer.strip() in body:
        return body
    return body + footer
