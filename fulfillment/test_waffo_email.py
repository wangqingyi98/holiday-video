import io
import json
import sqlite3
import tempfile
import time
import unittest
from pathlib import Path
from review import fingerprint
from waffo_email import prepare, deliver


class MailTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.folder = self.root / "files" / "preview"
        self.folder.mkdir(parents=True)
        (self.folder / "video.mp4").write_bytes(b"1234ftyp01234567890")
        (self.folder / "certificate.pdf").write_bytes(b"%PDF-123456789012345")
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.executescript("""
          CREATE TABLE previews(id,order_id,name,payment,event);
          INSERT INTO previews VALUES('preview','order','Mia','payment','event');
          CREATE TABLE delivery(preview,review_hash,ready,expires);
        """)
        self.db.execute("INSERT INTO delivery VALUES('preview',?,1,?)",
                        (fingerprint(self.folder),int(time.time())+3600))
        self.db.commit()

    def build(self):
        return prepare(self.db,self.root,"order","owner@gmail.com")

    def test_local_mock(self):
        pid, body = self.build()
        calls = []
        def mock(req,timeout):
            calls.append(req)
            return io.BytesIO(b'{"id":"mock"}')
        for _ in range(2):
            deliver(self.db,pid,body,"re_mock",mock)
        self.assertEqual(len(calls),1)
        msg = json.loads(calls[0].data)
        self.assertEqual(len(msg["attachments"]),2)
        self.assertEqual(msg["to"],["owner@gmail.com"])
        self.assertNotIn("127.0.0.1",msg["text"])

    def test_review(self):
        for field in ("ready","expires"):
            with self.subTest(field=field):
                self.db.execute("UPDATE delivery SET "+field+"=0")
                with self.assertRaises(ValueError):
                    self.build()
                self.db.rollback()

    def test_modified_file(self):
        (self.folder / "certificate.pdf").write_bytes(b"changed")
        with self.assertRaises(ValueError):
            self.build()

    def test_ambiguous_retry(self):
        pid, body = self.build()
        def timeout(req,**kwargs):
            raise TimeoutError()
        with self.assertRaises(TimeoutError):
            deliver(self.db,pid,body,"re_mock",timeout)
        self.db.execute("UPDATE sandbox_mail SET started=0")
        self.db.commit()
        with self.assertRaises(ValueError):
            deliver(self.db,pid,body,"re_mock",timeout)


if __name__ == "__main__":
    unittest.main()
