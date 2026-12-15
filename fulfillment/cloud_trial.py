"""Prepare an approved cloud sandbox gift for the configured owner only."""
import argparse
import hashlib
import json
import re
import sqlite3
import time
from datetime import datetime, timezone
from email.message import EmailMessage
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from waffo_email import deliver
from review import DATA, FILES


def prepare(label):
    if not re.fullmatch(r"[a-z0-9-]{2,32}", label):
        raise ValueError("Invalid trial label")
    root = DATA / "waffo"
    trial = json.loads((root / f"trial-{label}.json").read_text())
    cfg = json.loads((root / "cloud.json").read_text())
    origin = cfg["origin"]
    if not re.fullmatch(r"https://wonderpost-sandbox-inbox\.[a-z0-9-]+\.workers\.dev", origin):
        raise ValueError("Unrecognized host")
    request = Request(origin + "/admin/status", method="POST", headers={
        "User-Agent": "Wonderpost/1", "Authorization": "Bearer " + cfg["token"], "X-Preview": trial["id"]})
    with urlopen(request, timeout=25) as r:
        state = json.load(r)
    if not state["paid"] or not state["expires"] or state["expires"] < time.time() + 300:
        raise ValueError("No deliverable paid gift")
    choice = state["name"] + "-" + state["moment"]
    manifest = json.loads((DATA.parent / "fulfillment/v2-manifest.json").read_text())[choice]
    recipient = next(line.split("=", 1)[1].strip().strip('"') for line in
                     (DATA.parent / ".env.local").read_text(encoding="utf-8-sig").splitlines()
                     if line.startswith("WONDERPOST_TEST_EMAIL="))
    if not re.fullmatch(r"[A-Za-z0-9._+-]+@gmail\.com", recipient):
        raise ValueError("Expected owner Gmail")
    expires = datetime.fromtimestamp(state["expires"], timezone.utc).strftime("%d %b %Y, %H:%M UTC")
    links = [origin + "/d/" + trial["ticket"] + "/" + f for f in FILES]
    msg = EmailMessage()
    msg["Subject"] = "[Test] Your Wonderpost Santa gift for " + state["name"]
    msg["From"] = "Wonderpost <support@trywonderpost.com>"
    msg["To"] = recipient
    msg.set_content(f"Your test gift for {state['name']} is ready. No money was charged.\n\n"
                    f"Download your Santa video (MP4)\n{links[0]}\n\n"
                    f"Download your printable card (PDF)\n{links[1]}\n\n"
                    f"Links expire on {expires}. Anyone with these links can download the gift. "
                    "Please keep them private.\n\nQuestions? Reply to this email.\nWonderpost")
    (root / f"trial-{label}.eml").write_bytes(msg.as_bytes())
    for f, link in zip(FILES, links):
        if link not in msg.get_content().splitlines():
            raise ValueError("Incorrect email link")
        with urlopen(Request(link, headers={"User-Agent": "Wonderpost/1"}), timeout=90) as r:
            if r.status != 200 or hashlib.sha256(r.read(15000001)).hexdigest() != manifest[f]:
                raise ValueError("Cloud file mismatch")
        print(f, "verified")
    body = {"from": msg["From"], "to": [recipient], "subject": msg["Subject"], "text": msg.get_content()}
    return trial["id"], json.dumps(body).encode()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("label")
    parser.add_argument("--send-to-owner", action="store_true")
    args = parser.parse_args()
    try:
        pid, body = prepare(args.label)
        if args.send_to_owner:
            with sqlite3.connect(DATA / "waffo/test.sqlite") as db:
                print(deliver(db, pid, body, (DATA/"resend.key").read_text(encoding="utf-8-sig").strip()))
        else:
            print("Draft verified. No email sent.")
    except HTTPError as exc:
        raise SystemExit(f"HTTP {exc.code}")
