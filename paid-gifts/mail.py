"""Prepare a Wonderpost email for the purchasing adult without sending it."""

import re
from datetime import datetime, timezone
from email.message import EmailMessage
from email.utils import format_datetime
from html import escape

_SUPPORT = "support@trywonderpost.com"
_LABEL = r"[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?"
_ADDRESS = re.compile(rf"[a-zA-Z0-9!#$%&'*+/=?^_{{|}}~-]+(?:\.[a-zA-Z0-9!#$%&'*+/=?^_{{|}}~-]+)*@(?:{_LABEL}\.)+[a-zA-Z]{{2,63}}")
_GIFT = re.compile(rf"https://((?:{_LABEL}\.)+workers\.dev)/g/([A-Za-z0-9_-]{{43}})/")
_NAME = re.compile(r"[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ' -]{0,23}")
_EXPIRY = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(?:\.[0-9]{1,6})?Z")
_ACTIONS = (
    ("Start Santa’s Call", ""),
    ("Download Video", "download.mp4"),
    ("Download Keepsake Card", "card.pdf"),
)
_STEPS = (
    "Open the call in your phone’s built-in browser and turn up the media volume. "
    "Choose a delay, tap Start the surprise and keep the browser open. "
    "When it rings, let your child tap Accept. After the video, tap the envelope to open Santa’s letter."
)
_PLAIN_HELP = "If the call won’t open, copy the call link below and paste it into your phone’s built-in browser."
_HTML_HELP = "Having trouble? Press and hold the red call button, copy the link and paste it into your phone’s built-in browser."
_DISCLOSURE = (
    "The browser simulates a call with a prerecorded AI video. "
    "Santa can’t see or hear your child. The downloaded MP4 plays without the ringtone or buttons."
)
_PRIVACY = (
    "Keep these links private. Anyone with a link can access that gift. "
    "Save the video and printable PDF card before the links expire."
)


def _deadline(value):
    if not isinstance(value, str) or not _EXPIRY.fullmatch(value):
        raise ValueError("Expected a UTC expiration time ending in Z")
    try:
        stamp = datetime.fromisoformat(value[:-1] + "+00:00")
    except ValueError:
        raise ValueError("Invalid link expiration time") from None
    return stamp.strftime("%Y-%m-%d at %H:%M:%S UTC")


def _gift_sections(gifts):
    used = set()
    for gift in gifts:
        if not isinstance(gift, dict):
            raise ValueError("Expected gift details")
        name, base = gift.get("name"), gift.get("url")
        if not isinstance(name, str) or not _NAME.fullmatch(name):
            raise ValueError("Invalid first name")
        match = _GIFT.fullmatch(base) if isinstance(base, str) else None
        if not match or len(match[1]) > 253 or match[2] in used:
            raise ValueError("Invalid or duplicate private gift link")
        used.add(match[2])
        expires = "Links expire on " + _deadline(gift.get("expiresAt")) + "."
        title = f"A call for {name}"
        links = [(label, base + suffix) for label, suffix in _ACTIONS]
        text = "\n\n".join([title, *(f"{label}\n{url}" for label, url in links), expires])
        (_, call), (_, video), (_, card) = links
        html = f"""
        <div style="border:1px solid #dfcfac;border-radius:16px;padding:20px 12px;margin:20px 0;text-align:center">
          <h2 style="font:normal 28px/1.2 Georgia,serif;margin:0 0 18px;overflow-wrap:anywhere">{escape(title)}</h2>
          <table role="presentation" align="center" style="margin:0 auto" cellpadding="0" cellspacing="0">
            <tr><td bgcolor="#a33034" style="border-radius:28px;text-align:center;padding:14px 24px">
              <a href="{call}" style="color:#ffffff;text-decoration:none;font-weight:bold;display:block">{_ACTIONS[0][0]}</a>
            </td></tr>
          </table>
          <p style="margin:18px 0 0"><a href="{video}" style="color:#13483d;font-weight:bold">{_ACTIONS[1][0]}</a></p>
          <p style="margin:12px 0"><a href="{card}" style="color:#13483d;font-weight:bold">{_ACTIONS[2][0]}</a></p>
          <p style="margin:12px 0 0;color:#52645c;font-size:14px">{expires}</p>
        </div>"""
        yield text, html


def build_mail(recipient, gifts):
    """Return a two-part EmailMessage for one adult. The caller controls delivery."""
    if (not isinstance(recipient, str) or len(recipient) > 254 or
            len(recipient.partition("@")[0]) > 64 or not _ADDRESS.fullmatch(recipient)):
        raise ValueError("Expected a single adult email address")
    if not isinstance(gifts, (list, tuple)) or not 1 <= len(gifts) <= 2:
        raise ValueError("Expected one or two gifts")
    texts, cards = zip(*_gift_sections(gifts))
    heading = "Your Santa gift is ready" if len(gifts) == 1 else "Your Santa gifts are ready"
    contact = "Need help? Reply to this email or write to " + _SUPPORT + "."
    msg = EmailMessage()
    msg["From"] = f"Wonderpost <{_SUPPORT}>"
    msg["To"] = recipient
    msg["Subject"] = heading + " | Wonderpost"
    msg["Date"] = format_datetime(datetime.now(timezone.utc))
    msg.set_content("\n\n".join([heading, _STEPS, _PLAIN_HELP, *texts, _PRIVACY, _DISCLOSURE, contact, "Wonderpost"]))
    msg.add_alternative(f"""<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="background:#f4efdf;margin:0;padding:16px 8px;color:#133f35;font:16px/1.5 Arial,sans-serif">
<table role="presentation" width="100%" align="center" cellpadding="0" cellspacing="0"
 style="margin:0 auto;max-width:580px;border-collapse:separate">
<tr><td bgcolor="#103a32" style="padding:24px 18px 28px;text-align:center;border-radius:18px 18px 0 0">
  <p style="margin:0;color:#f7d78b;font-weight:bold;letter-spacing:3px;font-size:13px">✦ WONDERPOST ✦</p>
  <h1 style="font:normal 34px/1.2 Georgia,serif;color:#fff8e9;margin:14px 0 0">{heading}</h1>
</td></tr>
<tr><td bgcolor="#fffcf5" style="padding:22px 18px 26px;border-radius:0 0 18px 18px">
  <p style="margin:0">{_STEPS}</p>
  <p style="margin:12px 0 0;font-size:14px;color:#52645c">{_HTML_HELP}</p>
  {''.join(cards)}
  <p style="font-size:14px">{_PRIVACY}</p>
  <p style="font-size:14px">{_DISCLOSURE}</p>
  <p style="margin:18px 0 0;border-top:1px solid #dfcfac;padding-top:16px;font-size:14px">{contact}</p>
</td></tr></table></body></html>
""", subtype="html")
    return msg
