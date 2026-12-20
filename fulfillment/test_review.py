"""Offline regression tests. Run with python fulfillment/test_review.py."""
import base64
import io
import json
import sqlite3
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch
import resend_delivery
import review
import service


class ReviewFlow(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.db.row_factory = sqlite3.Row
        self.db.executescript("""
        CREATE TABLE previews(id TEXT PRIMARY KEY,checkout TEXT,name TEXT,order_id TEXT UNIQUE);
        INSERT INTO previews VALUES('p','c','Oliver',NULL);
        CREATE TABLE delivery(preview TEXT PRIMARY KEY,token TEXT,expires INTEGER,ready INTEGER DEFAULT 0,
                              sent INTEGER DEFAULT 0,resend_id TEXT,review_hash TEXT);
        """)
        self.checkout = dict(mode="test",status="completed",id="c",request_id="p",metadata={"preview_id":"p"},
            customer={"email":"parent@example.invalid"},order=dict(id="order",mode="test",status="paid",
            type="onetime",amount_paid=499,currency="USD",product="sample"))
        self.mock = self.enterContext(patch.object(service,"send_keepsake",return_value="test-id"))
        self.enterContext(patch.object(service,"DATA",self.root))
        self.enterContext(patch.object(service, "load_test_config", return_value={
            "CREEM_API_KEY": "creem_test_mock",
            "CREEM_PRODUCT_ID": "sample",
            "WONDERPOST_TEST_EMAIL": "inbox@example.invalid",
        }))
        self.enterContext(patch.object(service,"urlopen",side_effect=lambda *a,**k:io.BytesIO(json.dumps(self.checkout).encode())))
        (self.root/"resend.key").write_text("mock")
        (self.root/"video.mp4").write_bytes(b"0000ftyp"+bytes(20))
        (self.root/"certificate.pdf").write_bytes(b"%PDF-"+bytes(20))

    def process(self):
        service.fulfill(self.db,self.db.execute("SELECT * FROM previews").fetchone())

    def approve(self,name="Oliver"):
        review.approve(self.db,self.root,"order",self.root,name)

    def test_unpaid(self):
        self.checkout["status"]="pending"
        self.process()
        with self.assertRaises(ValueError): self.approve()
        self.mock.assert_not_called()

    def test_wrong_amount(self):
        self.checkout["order"]["amount_paid"]=1
        with self.assertRaises(ValueError): self.process()
        self.mock.assert_not_called()

    def test_review_before_send(self):
        self.process()
        self.process()
        with self.assertRaises(ValueError): self.approve("Avery")
        self.mock.assert_not_called()
        self.approve()
        self.process()
        self.process()
        self.mock.assert_called_once_with(self.root/"files"/"p","order","inbox@example.invalid","mock")
        with self.assertRaises(ValueError): self.approve()

    def test_changed_after_approval(self):
        self.process()
        self.approve()
        (self.root/"files"/"p"/"video.mp4").write_bytes(b"0000ftyp"+bytes(21))
        self.process()
        self.mock.assert_not_called()

    def test_missing_certificate(self):
        self.process()
        (self.root/"certificate.pdf").unlink()
        with self.assertRaises(FileNotFoundError): self.approve()
        self.process()
        self.mock.assert_not_called()

    def test_send_failure_keeps_reviewed_order_pending(self):
        self.process()
        self.approve()
        self.mock.side_effect = TimeoutError("test timeout")
        with self.assertRaises(TimeoutError):
            self.process()
        row = self.db.execute("SELECT ready, sent, resend_id FROM delivery").fetchone()
        self.assertEqual(tuple(row), (1, 0, None))

    def test_test_inbox_receives_only_approved_attachments(self):
        self.process()
        self.approve()
        self.mock.side_effect = resend_delivery.send_keepsake
        with patch.object(resend_delivery, "urlopen", return_value=io.BytesIO(b'{"id":"test-id"}')) as post:
            self.process()
        post.assert_called_once()
        request = post.call_args.args[0]
        self.assertEqual(request.get_header("Idempotency-key"), "wonderpost-test/order")
        payload = json.loads(request.data)
        self.assertEqual(payload["to"], ["inbox@example.invalid"])
        self.assertNotIn(b"parent@example.invalid", request.data)
        attachments = payload["attachments"]
        self.assertEqual(len(attachments), 2)
        for item, filename in zip(attachments, ("video.mp4", "certificate.pdf")):
            self.assertEqual(item["filename"], "Wonderpost-" + filename)
            self.assertEqual(base64.b64decode(item["content"]), (self.root / filename).read_bytes())
        row = self.db.execute("SELECT sent, resend_id FROM delivery").fetchone()
        self.assertEqual(tuple(row), (1, "test-id"))


class TestConfig(unittest.TestCase):
    def test_reject_non_test_key(self):
        service.load_test_config.cache_clear()
        self.addCleanup(service.load_test_config.cache_clear)
        with patch.object(Path, "read_text", return_value="CREEM_API_KEY=invalid"):
            with self.assertRaisesRegex(RuntimeError, "Test key required"):
                service.load_test_config()


if __name__ == "__main__":
    unittest.main()
