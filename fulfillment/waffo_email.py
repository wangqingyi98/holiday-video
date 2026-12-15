"""Deliver only an approved fictional Mia order to the configured owner's Gmail."""
import argparse
import base64
import hashlib
import json
import re
import sqlite3
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from review import DATA, FILES


def prepare(db, root, order, recipient):
    if not re.fullmatch(r"[A-Za-z0-9._+-]+@gmail\.com", recipient):
        raise ValueError("Expected the configured test Gmail")
    row = db.execute("""SELECT d.preview,d.review_hash FROM delivery d
        JOIN previews p ON p.id=d.preview WHERE p.order_id=? AND p.name='Mia'
        AND p.payment IS NOT NULL AND p.event IS NOT NULL AND d.ready=1 AND d.expires>?""",
        (order, int(time.time()))).fetchone()
    if not row:
        raise ValueError("No approved unexpired Mia test order")
    pid, hashes = row
    folder = root / "files" / pid
    attachments = []
    for name in FILES:
        path = folder / name
        if path.is_symlink() or folder.resolve().parent != (root / "files").resolve():
            raise ValueError("Invalid file path")
        content = path.read_bytes()
        if hashlib.sha256(content).hexdigest() != json.loads(hashes)[name]:
            raise ValueError("Files changed since review")
        attachments.append({"filename": "Wonderpost-" + name,
                            "content": base64.b64encode(content).decode("ascii")})
    payload = {"from": "Wonderpost <support@trywonderpost.com>", "to": [recipient],
               "subject": "[Test] Your Wonderpost Santa video and Nice List certificate",
               "text": "This is a test order for Mia. No money was charged.\n\n"
                       "Your Santa video (MP4) and printable Nice List certificate (PDF) "
                       "are attached. You can save both files to your phone.\n\n"
                       "For help, reply to this email.\nWonderpost",
               "attachments": attachments}
    return pid, json.dumps(payload).encode()


def deliver(db, pid, body, key, transport=urlopen):
    if not key.startswith("re_"):
        raise ValueError("Missing Resend credential")
    db.execute("""CREATE TABLE IF NOT EXISTS sandbox_mail(
        preview TEXT PRIMARY KEY, digest TEXT NOT NULL, started INTEGER NOT NULL, receipt TEXT)""")
    digest = hashlib.sha256(body).hexdigest()
    db.execute("BEGIN IMMEDIATE")
    with db:
        db.execute("INSERT OR IGNORE INTO sandbox_mail VALUES(?,?,?,NULL)", (pid,digest,int(time.time())))
        saved, started, receipt = db.execute(
            "SELECT digest,started,receipt FROM sandbox_mail WHERE preview=?", (pid,)).fetchone()
        if receipt:
            return "Already accepted"
        if saved != digest or time.time() - started > 23 * 3600:
            raise ValueError("Check previous delivery in Resend before retrying")
    request = Request("https://api.resend.com/emails",data=body,headers={
        "Authorization":"Bearer "+key, "Idempotency-Key":"waffo-mia-test/"+pid,
        "Content-Type":"application/json","User-Agent":"Wonderpost/1"})
    with transport(request,timeout=60) as response:
        receipt = json.load(response)["id"]
    if not receipt:
        raise ValueError("No receipt")
    with db:
        db.execute("UPDATE sandbox_mail SET receipt=? WHERE preview=?", (receipt,pid))
    return "Accepted by Resend"


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("order")
    parser.add_argument("--send-to-owner",action="store_true")
    args = parser.parse_args()
    root = DATA / "waffo"
    values = dict(line.split("=",1) for line in (DATA.parent / ".env.local").read_text(
        encoding="utf-8-sig").splitlines() if line.startswith("WONDERPOST_TEST_EMAIL="))
    with sqlite3.connect(root / "test.sqlite") as db:
        pid, body = prepare(db,root,args.order,values["WONDERPOST_TEST_EMAIL"].strip().strip('"'))
        if args.send_to_owner:
            try:
                print(deliver(db,pid,body,(DATA/"resend.key").read_text(encoding="utf-8-sig").strip()))
            except HTTPError as exc:
                raise SystemExit(f"Resend HTTP {exc.code}")
        else:
            print("Dry run only. Verified two attachments. Payload bytes:",len(body))
