"""Local state and safe retries. No real key, uploads, payments, or messages."""
import tempfile
import unittest
from unittest.mock import patch
from pathlib import Path
import json
from email import policy
from email.parser import BytesParser

import deliver as d


class DeliveryTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.work = Path(folder.name)
        data = {'video': self.work / 'gift.mp4', 'card': self.work / 'gift.pdf'}
        data['video'].write_bytes(b'\0\0\0\x18ftyp' + b'0' * 30)
        data['card'].write_bytes(b'%PDF-1.7\n' + b'0' * 30)
        self.custom = dict(name='Taylor', **data)
        for name, value in [('STATE', self.work), ('key', lambda: 'a' * 43)]:
            obj = patch.object(d, name, value)
            obj.start()
            self.addCleanup(obj.stop)
        obj = patch.object(d, 'call')
        self.transport = obj.start()
        self.addCleanup(obj.stop)
        self.ref = 'EXAMPLE-1234'
        self.email = 'parent@example.com'

    def issue(self, email=None):
        return d.issue(self.ref, email or self.email, [], custom=self.custom, confirmed=True)

    def test_manual_guard_before_io(self):
        with self.assertRaises(ValueError):
            d.issue(self.ref, self.email, [], custom=self.custom)
        with self.assertRaises(ValueError):
            self.issue('one@example.com, two@example.com')
        with self.assertRaises(ValueError):
            d.issue(self.ref, self.email, ['WB-11', 'WB-12'], confirmed=True)
        self.transport.assert_not_called()

    def test_resumes_same_manifest_after_interrupted_publish(self):
        self.transport.side_effect = [None, None, RuntimeError('test offline')]
        with self.assertRaises(RuntimeError):
            self.issue()
        with self.assertRaises(ValueError):
            d.lookup(self.ref)
        manifest = self.transport.call_args.args[3]
        self.assertNotIn(self.email.encode(), manifest)
        self.assertNotIn(self.ref.encode(), manifest)
        self.assertEqual(json.loads(manifest)['items'][0]['scene'], 'custom')
        self.transport.side_effect = None
        self.issue()
        self.assertEqual(self.transport.call_args.args[3], manifest)

    def test_draft_idempotent_and_reject_wrong_address_or_changed_files(self):
        path = self.issue()
        msg = BytesParser(policy=policy.default).parsebytes(path.read_bytes())
        self.assertEqual(msg['X-Unsent'], '1')
        self.assertEqual(str(msg['To']), self.email)
        self.assertEqual(self.issue(), path)
        self.assertEqual(d.lookup(self.ref), path)
        with self.assertRaises(ValueError):
            self.issue('another@example.com')
        self.custom['card'].write_bytes(b'%PDF-' + b'1' * 40)
        with self.assertRaises(ValueError):
            self.issue()
        self.assertEqual(self.transport.call_count, 3)
        path.write_bytes(b'edited')
        with self.assertRaises(ValueError):
            d.lookup(self.ref)

    def test_revoke_and_retry_withdrawal(self):
        path = self.issue()
        self.transport.side_effect = RuntimeError('lost connection')
        with self.assertRaises(RuntimeError):
            d.revoke(self.ref)
        with self.assertRaises(ValueError):
            d.lookup(self.ref)
        with self.assertRaises(ValueError):
            self.issue()
        self.transport.side_effect = None
        d.revoke(self.ref)
        self.assertFalse(path.exists())
        self.assertEqual(self.transport.call_args.args[0], 'DELETE')
        self.transport.reset_mock()
        d.revoke(self.ref)
        with self.assertRaises(ValueError):
            self.issue()
        self.transport.assert_not_called()

    def test_expiry_prevents_reissue(self):
        self.issue()
        with patch.object(d.time, 'time', return_value=d.time.time() + 31 * 86400):
            with self.assertRaises(ValueError):
                self.issue()
            with self.assertRaises(ValueError):
                d.lookup(self.ref)

    def test_custom_format(self):
        self.custom['video'].write_bytes(b'x' * 128)
        with self.assertRaises(ValueError):
            self.issue()
        self.transport.assert_not_called()


if __name__ == '__main__':
    unittest.main()
