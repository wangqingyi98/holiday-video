"""Offline coverage only. Signed links and mail are fixtures."""
from pathlib import Path
import hashlib
import json
import tempfile
import unittest
from unittest.mock import patch

import deliver as desk
import stock_languages as stock
from mail import build_mail
from mail_languages import COPY


class Languages(unittest.TestCase):
    def test_sku_matrix(self):
        singles = families = 0
        for lang in ("en", *stock.LANGUAGES):
            end = "" if lang == "en" else "-" + lang.upper()
            for a, (name, _) in desk.stock.CHOICES.items():
                self.assertEqual(stock.split_codes([a + end], desk.stock), (lang, [a]))
                singles += 1
                for b, (other, _) in desk.stock.CHOICES.items():
                    codes = [a + end, b + end]
                    if name == other:
                        self.assertRaises(ValueError, stock.split_codes, codes, desk.stock)
                    else:
                        self.assertEqual(stock.split_codes(codes, desk.stock), (lang, [a, b]))
                        families += 1
        self.assertEqual((singles, families), (168, 6048))
        for bad in [None, [], ["WB-11-JP"], ["WB-11-en"], ["WB-11-ES\n"],
                    ["WB-11", "WB-21-ES"], ["WB-11-JA", "WB-21-DE"],
                    ["WB-11-ES", "WB-22-ES", "WB-33-ES"], ["WB-21-EN"]]:
            self.assertRaises(ValueError, desk.files_for, bad, None)

    def test_cues(self):
        for cue in ("", "00:00:01.100 --> 00:00:01.000\nHey",
                    "00:00:10.000 --> 00:00:36.000\nHey",
                    "00:00:01.000 --> 00:00:02.000\n<b>Hi</b>",
                    "00:00:01.000 --> 00:00:02.000\nHi\n\n00:00:01.500 --> 00:00:03.000\nText"):
            self.assertRaises(ValueError, stock.captions, ("WEBVTT\n\n" + cue).encode())

    def test_complete_verified_pair_or_stop(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            folder = root / 'ja' / 'WB-11'
            folder.mkdir(parents=True)
            item = dict(language="ja", name="Mia", scene="help")
            spec = root / "inventory.json"
            for key, blob in [("video.mp4", b"0000ftyp" + b"a" * 70),
                              ("certificate.pdf", b"%PDF-" + b"b" * 40),
                              ("video.vtt", "WEBVTT\n\n00:00:01.000 --> 00:00:02.250\nミア".encode())]:
                (folder / key).write_bytes(blob)
                item[key] = hashlib.sha256(blob).hexdigest()
            spec.write_text(json.dumps({"WB-11-JA": item}))
            with patch.object(stock, 'STOCK', root), patch.object(stock, 'MANIFEST', spec):
                rows = desk.files_for(['WB-11-JA'], None)
                self.assertEqual(rows[0][2]['cues'], [[1000, 2250, 'ミア']])
                path, gifts, manifest = desk.prepare("TESTONLY", rows, 'x'*43, 1820000000)
                self.assertEqual(gifts[0]["lang"], 'ja')
                self.assertEqual(manifest["items"][0]["lang"], 'ja')
                self.assertEqual(manifest["items"][0]["cues"], rows[0][2]['cues'])
                for k in ["video.mp4", "certificate.pdf", "video.vtt"]:
                    p = folder / k
                    original = p.read_bytes()
                    p.write_bytes(original + b"\n")
                    self.assertRaises(ValueError, desk.files_for, ["WB-11-JA"], None)
                    p.write_bytes(original)
                item['name'] = "Liam"
                spec.write_text(json.dumps({"WB-11-JA":item}))
                self.assertRaises(ValueError, desk.files_for, ["WB-11-JA"], None)

    def test_custom(self):
        demo = {"video": "demo.mp4", "card": "demo.pdf"}
        with patch.object(desk, "validate_file", side_effect=lambda path, kind: kind.encode()):
            for lang, name in [("es", "María"), ("de", "Jürgen"), ("ja", "ミア"),
                               ("ja", "陽葵"), ("ja", "Avery"), ("en", "June")]:
                request = dict(demo, lang=lang, name=name)
                rows = desk.files_for([], request)
                self.assertRaises(ValueError, desk.files_for, ["WB-11"], request)
                _, gifts, data = desk.prepare("local", rows, "q"*43, 1800000000)
                item, = data["items"]
                self.assertEqual((item["scene"], item["name"]), ("custom", name))
                self.assertEqual(item.get("lang", "en"), lang)
                if lang != "en":
                    self.assertEqual(item["cues"], [])
                else:
                    self.assertNotIn("cues", item)
                    self.assertEqual(rows, desk.files_for([], dict(demo, name=name)))
                body = build_mail("adult@example.org", gifts).get_body(("html",)).get_content()
                self.assertIn(f'<html lang="{lang}">', body)
                self.assertIn(name, body)
                self.assertIn(gifts[0]["url"] + ("#" + lang if lang != "en" else ""), body)
            for lang, name in [("es", "ミア"), ("en", "ミア"), ("de", "<img>"),
                               ("jp", "Mia"), ("ja", "ミア!"), ("ja", "あ"*25),
                               ("en", ""), ("de", "Max\nJoe"), ("ja", None)]:
                self.assertRaises(ValueError, desk.files_for, [], dict(demo, name=name, lang=lang))

    def test_mail(self):
        for lang in stock.LANGUAGES:
            items = [dict(name=name, lang=lang, expiresAt="2027-01-20T00:00:00Z",
                          url="https://test.example.workers.dev/g/" + ch*43 + "/")
                     for name, ch in (("Mia", "a"), ("Avery", "b"))]
            for n in (1, 2):
                m = build_mail("adult@example.com", items[:n])
                self.assertIn(COPY[lang]["headings"][n-1], m["Subject"])
                html = m.get_body(('html',)).get_content()
                self.assertIn(f'<html lang="{lang}">', html)
                for content in (html, m.get_body(('plain',)).get_content()):
                    for gift in items[:n]:
                        for suffix in ('#'+lang, 'download.mp4', 'card.pdf'):
                            self.assertEqual(content.count(gift['url']+suffix), 1)
                    self.assertEqual(content.count("2027-01-20 00:00:00 UTC"), n)
                    self.assertIn(COPY[lang]["disclosure"], content)
            items[0].pop('lang')
            self.assertRaises(ValueError, build_mail, 'adult@example.com', items)
            items[0]['lang'] = 'invalid'
            self.assertRaises(ValueError, build_mail, 'adult@example.com', items[:1])


if __name__ == "__main__":
    unittest.main()
