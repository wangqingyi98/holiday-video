"""Manual review for local test orders. No network or payment credentials."""
import argparse
import hashlib
import json
import sqlite3
import tempfile
import time
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / ".wonderpost"
FILES = ("video.mp4", "certificate.pdf")


def fingerprint(folder):
    result = {}
    for name in FILES:
        path = folder / name
        if path.is_symlink() or not 16 < path.stat().st_size <= 15_000_000:
            raise ValueError("Invalid attachment size or symlink")
        content = path.read_bytes()
        if not (content[4:8] == b"ftyp" if name.endswith(".mp4") else content.startswith(b"%PDF-")):
            raise ValueError("Invalid attachment format")
        result[name] = hashlib.sha256(content).hexdigest()
    return json.dumps(result, sort_keys=True)


def approved(row, folder):
    return bool(row["ready"] and not row["sent"] and row["review_hash"]
                and row["review_hash"] == fingerprint(folder))


def approve(db, data, order, folder, expected_name):
    db.execute("BEGIN IMMEDIATE")
    with db:
        row = db.execute("""SELECT p.id,p.name FROM previews p JOIN delivery d ON p.id=d.preview
                            WHERE p.order_id=? AND d.sent=0 AND d.ready=0""", (order,)).fetchone()
        if not row or row[1] != expected_name:
            raise ValueError("No matching paid order awaiting review")
        pid = row[0]
        dest = data / "files" / pid
        if dest.resolve().parent != (data / "files").resolve() or dest.is_symlink():
            raise ValueError("Invalid delivery directory")
        digest = fingerprint(folder)
        dest.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=dest.parent) as tmp:
            stage = Path(tmp)
            for name in FILES:
                (stage / name).write_bytes((folder / name).read_bytes())
            if fingerprint(stage) != digest:
                raise ValueError("Files changed during approval")
            for name in FILES:
                (stage / name).replace(dest / name)
        db.execute("UPDATE delivery SET ready=1,review_hash=?,expires=? WHERE preview=?",
                   (digest, int(time.time()) + 604800, pid))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--approve", metavar="TEST_ORDER_ID")
    parser.add_argument("--name")
    parser.add_argument("--folder", type=Path)
    args = parser.parse_args()
    with sqlite3.connect(DATA / "test.sqlite", timeout=10) as db:
        if args.approve:
            if not args.folder or not args.name:
                parser.error("Provide --folder and --name after reviewing both files")
            approve(db, DATA, args.approve, args.folder, args.name)
            print("Approved for test delivery")
        else:
            for row in db.execute("""SELECT p.order_id,p.name,p.message,d.ready FROM previews p
                                    JOIN delivery d ON p.id=d.preview WHERE d.sent=0"""):
                print("Approved" if row[3] else "Review required", *row[:3])
