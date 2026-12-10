"""Run the loopback-only Creem test delivery service from the project directory."""
import html
import json
import logging
import secrets
import shutil
import smtplib
import sqlite3
import sys
import tempfile
import threading
import time
from contextlib import closing
from email.message import EmailMessage
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlencode, urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / ".wonderpost"
sys.path.insert(0, str(DATA / "deps"))
from render import render

PORT = 3186
FILES = {"video.mp4": "video/mp4", "certificate.pdf": "application/pdf"}
CONFIG = dict(line.split("=", 1) for line in (ROOT/".env.local").read_text().splitlines() if "=" in line)
if not CONFIG["CREEM_API_KEY"].startswith("creem_test_"):
    raise RuntimeError("Test key required")


def connect():
    connection = sqlite3.connect(DATA/"test.sqlite", timeout=10)
    connection.row_factory = sqlite3.Row
    return connection


class Download(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Download URLs are bearer credentials.

    def do_HEAD(self):
        self.serve(False)

    def do_GET(self):
        self.serve(True)

    def serve(self, send_body):
        parts = urlsplit(self.path).path.split("/")
        if len(parts) != 4 or parts[1] != "download" or parts[3] not in FILES:
            return self.send_error(404)
        with closing(connect()) as db:
            row = db.execute("SELECT preview FROM delivery WHERE token=? AND expires>? AND ready=1",
                             (parts[2], time.time())).fetchone()
        if not row:
            return self.send_error(404)
        path = DATA/"files"/row["preview"]/parts[3]
        if not path.is_file():
            return self.send_error(404)
        self.send_response(200)
        self.send_header("Content-Type", FILES[parts[3]])
        self.send_header("Content-Length", str(path.stat().st_size))
        self.send_header("Content-Disposition", 'attachment; filename="wonderpost-' + parts[3] + '"')
        self.send_header("Cache-Control", "private, no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        if send_body:
            with path.open("rb") as src:
                shutil.copyfileobj(src, self.wfile)


def fulfill(db, preview):
    checkout_id = preview["checkout"]
    query = urlencode({"checkout_id": checkout_id})
    req = Request("https://test-api.creem.io/v1/checkouts?" + query,
                  headers={"x-api-key": CONFIG["CREEM_API_KEY"], "User-Agent": "Wonderpost-test/1"})
    with urlopen(req, timeout=20) as response:
        checkout = json.load(response)
    order = checkout.get("order") or {}
    if checkout["status"] != "completed":
        return
    product = CONFIG["CREEM_PRODUCT_ID"]
    pid = preview["id"]
    if not (checkout["mode"] == "test" and checkout["id"] == checkout_id and
            checkout.get("request_id") == pid and checkout.get("metadata", {}).get("preview_id") == pid and
            order.get("product") == product and order.get("mode") == "test" and order.get("type") == "onetime" and
            order.get("status") == "paid" and order.get("currency") == "USD" and order.get("amount_paid") == 499 and
            order.get("id") and preview["order_id"] in (None, order["id"])):
        raise ValueError("Payment mismatch")
    recipient = checkout["customer"]["email"]
    with db:
        db.execute("UPDATE previews SET order_id=? WHERE id=?", (order["id"], pid))
        db.execute("INSERT OR IGNORE INTO delivery(preview,token,expires) VALUES(?,?,?)",
                   (pid, secrets.token_urlsafe(32), int(time.time()) + 7*86400))
    row = db.execute("SELECT * FROM delivery WHERE preview=?", (pid,)).fetchone()
    dest = DATA/"files"/pid
    if not row["ready"]:
        dest.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=dest.parent) as temp:
            render(preview["name"], preview["message"], Path(temp))
            for filename in FILES:
                (Path(temp)/filename).replace(dest/filename)
        with db:
            db.execute("UPDATE delivery SET ready=1 WHERE preview=?", (pid,))
    base = f"http://localhost:{PORT}/download/{row['token']}/"
    msg = EmailMessage()
    msg["Message-ID"] = f"<{order['id']}@wonderpost.test>"
    msg["From"] = "Wonderpost <delivery@wonderpost.test>"
    msg["To"] = recipient
    msg["Subject"] = "Your Wonderpost Christmas keepsake is ready"
    content = f"Santa’s Christmas keepsake for {preview['name']} is ready."
    msg.set_content(f"{content}\n\nVideo: {base}video.mp4\nNice List certificate: {base}certificate.pdf\n\nLinks are valid for seven days from fulfillment.\nTest order {order['id']}")
    msg.add_alternative(f"<p>{html.escape(content)}</p><p><a href='{base}video.mp4'>Download the Christmas video (MP4)</a></p><p><a href='{base}certificate.pdf'>Download the Nice List certificate (PDF)</a></p><p>Your links are valid for seven days from fulfillment.</p><p>Test order {html.escape(order['id'])}</p>", subtype="html")
    # Recover if the SMTP sink accepted the message before the last DB commit.
    with urlopen("http://127.0.0.1:8025/api/v1/search?" + urlencode({"query": "message-id:" + msg["Message-ID"].strip("<>")}), timeout=8) as r:
        found = json.load(r)["messages"]
    if not any(m["MessageID"].strip("<>") == msg["Message-ID"].strip("<>") for m in found):
        with smtplib.SMTP("127.0.0.1", 1025, timeout=15) as smtp:
            smtp.send_message(msg)
    with db:
        db.execute("UPDATE delivery SET sent=1 WHERE preview=?", (pid,))


def poll():
    retry = {}
    while True:
        try:
            with closing(connect()) as db:
                rows = db.execute("""SELECT p.* FROM previews p LEFT JOIN delivery d ON d.preview=p.id
                                    WHERE p.checkout IS NOT NULL AND COALESCE(d.sent,0)=0""").fetchall()
                for row in rows:
                    if retry.get(row["id"], 0) > time.monotonic():
                        continue
                    retry[row["id"]] = time.monotonic() + 45
                    try:
                        fulfill(db, row)
                    except Exception:
                        logging.exception("Test fulfillment failed for preview %s", row["id"])
        except sqlite3.Error:
            logging.exception("Delivery database unavailable")
        time.sleep(5)


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", PORT), Download)
    with closing(connect()) as db:
        db.execute("""CREATE TABLE IF NOT EXISTS delivery(preview TEXT PRIMARY KEY, token TEXT UNIQUE NOT NULL,
                   expires INTEGER NOT NULL, ready INTEGER DEFAULT 0, sent INTEGER DEFAULT 0)""")
        db.commit()
    threading.Thread(target=poll, daemon=True).start()
    server.serve_forever()
