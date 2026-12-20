"""Offline-only desktop handoff with real private family stock and stubbed HTTP."""
from email import policy
from email.parser import BytesParser
from pathlib import Path
from types import SimpleNamespace
import tempfile
import time
import unittest
from unittest.mock import patch

import operator_cli  # makes the desktop helpers importable from this directory
import recovery
import deliver


class RecoveryTest(unittest.TestCase):
    def setUp(self):
        self.scratch = tempfile.TemporaryDirectory()
        self.addCleanup(self.scratch.cleanup)
        self.order = 'OwnerFixture01'
        self.recipient = 'adult@example.org'
        self.state = {'codes': ['WB-23', 'WB-76'], 'expires': int(time.time()) + 600}
        self.confirmations = 0
        self.mode = 'ok'
        self.location = Path(self.scratch.name)
        self.secret = 'x' * 43
        self.rows = deliver.files_for(self.state['codes'], None)
        _, self.gifts, _ = deliver.prepare(self.order, self.rows, self.secret, self.state['expires'])

    def check(self, path, payload):
        self.assertEqual(path, '/handoff')
        self.assertEqual(payload, {'order': self.order, 'contactHash': deliver.sha(self.recipient.encode())})
        self.confirmations += 1
        ok = not (self.confirmations > 1 and self.mode == 'refund')
        return SimpleNamespace(status_code=200 if ok else 409, json=lambda: self.state)

    def read(self, url, allow_redirects, timeout):
        self.assertFalse(allow_redirects)
        for gift, (name, scene, files) in zip(self.gifts, self.rows):
            if url.startswith(gift['url']):
                suffix = url[len(gift['url']):]
                if suffix == 'details':
                    details = dict(name=name, scene=scene, expiresAt=gift['expiresAt'])
                    if 'lang' in files:
                        details.update(lang=files['lang'], cues=files['cues'])
                    if self.mode == 'language':
                        details['lang'] = 'en'
                    if self.mode == 'captions':
                        details['cues'] = []
                    if self.mode == 'wrong':
                        details['name'] = 'Unknown'
                    return SimpleNamespace(status_code=200, json=lambda: details)
                kind = {'download.mp4': 'video', 'card.pdf': 'card'}[suffix]
                content = files[kind]
                if self.mode == 'corrupt' and name == 'Liam' and kind == 'card':
                    content = b'incomplete'
                return SimpleNamespace(status_code=200, content=content)
        self.fail('unexpected URL')

    def recover(self, checked=True):
        with patch.object(deliver, 'STATE', self.location), patch.object(deliver, 'key', return_value=self.secret), \
                patch.object(recovery.requests, 'Session') as session:
            session.return_value.__enter__.return_value.get.side_effect = self.read
            return recovery.prepare_draft(self.order, self.recipient, self.check, checked=checked)

    def test_same_order_no_send(self):
        file = self.recover()
        self.assertEqual(self.confirmations, 2)
        mail = BytesParser(policy=policy.default).parsebytes(file.read_bytes())
        self.assertEqual(mail['X-Unsent'], '1')
        self.assertEqual(mail['To'], self.recipient)
        for gift in self.gifts:
            self.assertIn(gift['url'], mail.get_body(('plain',)).get_content())
        self.assertEqual(file, self.recover())

    def test_localized_drafts(self):
        for lang in ['es', 'de', 'ja']:
            self.state['codes'] = ['WB-23-' + lang.upper(), 'WB-76-' + lang.upper()]
            self.rows = deliver.files_for(self.state['codes'], None)
            _, self.gifts, _ = deliver.prepare(self.order, self.rows, self.secret, self.state['expires'])
            self.mode = 'ok'
            mail = BytesParser(policy=policy.default).parsebytes(self.recover().read_bytes())
            html = mail.get_body(('html',)).get_content()
            self.assertIn(f'<html lang="{lang}">', html)
            for gift in self.gifts:
                self.assertIn(gift['url'] + '#' + lang, html)
            for self.mode in ['language', 'captions']:
                with self.assertRaises(ValueError):
                    self.recover()

    def test_fail_closed(self):
        with self.assertRaises(ValueError):
            self.recover(False)
        for self.mode in ['wrong', 'corrupt', 'refund']:
            self.confirmations = 0
            with self.assertRaises(ValueError):
                self.recover()
        self.assertFalse(list(self.location.rglob('*.eml')))


if __name__ == '__main__':
    unittest.main()
