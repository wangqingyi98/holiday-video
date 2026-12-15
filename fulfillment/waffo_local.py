"""Approve only the fictional Mia sandbox order. No outbound mail."""
import argparse
import sqlite3
import time
from email.message import EmailMessage
from pathlib import Path
from review import approve, approved, DATA, FILES


def process(data, order=None):
    root = data / "waffo"
    with sqlite3.connect(root / "test.sqlite", timeout=10) as db:
        db.row_factory = sqlite3.Row
        query = """SELECT p.order_id,p.name,d.* FROM previews p
                   JOIN delivery d ON d.preview=p.id"""
        if not order:
            for row in db.execute(query):
                print(row["order_id"], row["name"], "saved locally" if row["sent"] else "review required")
            return
        row = db.execute(query + " WHERE p.order_id=?", (order,)).fetchone()
        if not row or row["name"] != "Mia":
            raise ValueError("Expected a matching Mia test payment")
        if not row["ready"]:
            approve(db, root, order, data / "gift31" / "Mia", "Mia")
        db.execute("BEGIN IMMEDIATE")
        row = db.execute(query + " WHERE p.order_id=?", (order,)).fetchone()
        if row["sent"]:
            return
        if row["expires"] <= time.time() or not approved(row, root / "files" / row["preview"]):
            raise ValueError("Review invalid")
        box = root / "outbox"
        box.mkdir(exist_ok=True)
        dest = box / (row["preview"] + ".eml")
        msg = EmailMessage()
        msg["Subject"] = "[LOCAL TEST] Santa's gift for Mia"
        msg["To"] = "parent@example.invalid"
        msg["From"] = "wonderpost@example.invalid"
        links = [f"http://127.0.0.1:3196/download/{row['token']}/{name}" for name in FILES]
        msg.set_content("Local test only. Links expire seven days after review.\n\n" + "\n".join(links))
        temp = dest.with_suffix(".tmp")
        temp.write_bytes(msg.as_bytes())
        temp.replace(dest)
        db.execute("UPDATE delivery SET sent=1 WHERE preview=?", (row["preview"],))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--approve", metavar="ORDER_ID")
    process(DATA, parser.parse_args().approve)
