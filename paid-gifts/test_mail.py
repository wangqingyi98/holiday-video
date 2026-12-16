"""Offline tests for the private gift email. All sample links are fictitious."""

from email import policy
from email.parser import BytesParser
from html.parser import HTMLParser
import unittest

from mail import build_mail


ADULT = "parent+gifts@example.com"
MIA = {
    "name": "Mia",
    "url": "https://gifts.example.workers.dev/g/" + "A" * 43 + "/",
    "expiresAt": "2026-12-23T20:18:00.300Z",
}
AVERY = {
    "name": "Avery",
    "url": "https://gifts.example.workers.dev/g/" + "-_" * 21 + "Q/",
    "expiresAt": "2026-12-24T01:02:03Z",
}
LABELS = ["Start Santa’s Call", "Download Video", "Download Keepsake Card"]


class EmailHTML(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.links = []
        self.resources = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "a":
            self.links.append(attrs["href"])
        if "src" in attrs or tag in ("script", "form", "iframe"):
            self.resources.append(tag)


class MailTests(unittest.TestCase):
    def render(self, gifts):
        raw = build_mail(ADULT, gifts).as_bytes(policy=policy.SMTP)
        message = BytesParser(policy=policy.default).parsebytes(raw)
        self.assertFalse(message.defects)
        self.assertEqual(message["To"], ADULT)
        self.assertEqual(message["From"], "Wonderpost <support@trywonderpost.com>")
        self.assertNotIn(ADULT, message["Subject"])
        self.assertNotIn("https", message["Subject"])
        for gift in gifts:
            self.assertNotIn(gift["name"], message["Subject"])
        self.assertEqual(message.get_content_type(), "multipart/alternative")
        self.assertEqual([p.get_content_type() for p in message.iter_parts()], ["text/plain", "text/html"])
        plain, html = [p.get_content() for p in message.iter_parts()]
        parsed = EmailHTML(html)
        self.assertFalse(parsed.resources)
        expected_links = [gift["url"] + suffix for gift in gifts for suffix in ("", "download.mp4", "card.pdf")]
        self.assertEqual(parsed.links, expected_links)
        self.assertEqual([line for line in plain.splitlines() if line.startswith("https://")], expected_links)
        for body in (plain, html):
            self.assertNotIn(ADULT, body)
            self.assertIn("support@trywonderpost.com", body)
            self.assertIn("volume", body)
            self.assertIn("built-in browser", body)
            self.assertIn("copy the", body)
            self.assertIn("paste it", body)
            self.assertIn("keep the browser open", body)
            self.assertIn("prerecorded", body)
            self.assertIn("private", body)
            for label in LABELS:
                self.assertEqual(body.count(label), len(gifts))
        return plain, html

    def test_single(self):
        for body in self.render([MIA]):
            self.assertIn("A call for Mia", body)
            self.assertIn("2026-12-23 at 20:18:00 UTC", body)

    def test_family_links_stay_with_each_child(self):
        for body in self.render([MIA, AVERY]):
            first, second = body.split("A call for Avery")
            self.assertIn("A call for Mia", first)
            self.assertNotIn(AVERY["url"], first)
            self.assertNotIn(MIA["url"], second)
            self.assertIn("2026-12-23 at 20:18:00 UTC", first)
            self.assertIn("2026-12-24 at 01:02:03 UTC", second)

    def test_custom_first_name(self):
        plain, html = self.render([{**MIA, "name": "Éva O'Neil", "script": "omit this note"}])
        self.assertIn("Éva O'Neil", plain)
        self.assertIn("Éva O&#x27;Neil", html)
        self.assertNotIn("omit this note", plain + html)

    def test_reject_ambiguous_recipient_and_bad_headers(self):
        for address in (None, "", "abc@def", "parent@example..org", "a..b@example.com",
                        "a@example.com,b@example.com", "a@example.com\r\nBcc: b@example.com",
                        "Adult <parent@example.com>", "a" * 65 + "@example.com"):
            with self.subTest(address=address), self.assertRaises(ValueError):
                build_mail(address, [MIA])

    def test_reject_invalid_or_duplicate_gifts(self):
        for gifts in (None, [], [None], [{}], [MIA, AVERY, MIA], [MIA, {**MIA, "name": "Avery"}],
                      [{**MIA, "name": "<div>"}], [{**MIA, "name": "Mia\r\n"}],
                      [{**MIA, "expiresAt": "2026-02-30T13:00:00Z"}],
                      [{**MIA, "expiresAt": "2026-12-25T22:00:00"}]):
            with self.subTest(gifts=gifts), self.assertRaises(ValueError):
                build_mail(ADULT, gifts)

    def test_reject_untrusted_urls(self):
        base = MIA["url"]
        for url in (None, "", base.replace("https:", "http:"), base + "?key=value", base + "#fragment",
                    base.replace("workers.dev", "workers.dev.evil.example"),
                    base.replace("gifts.", "evil@gifts."), base.replace("gifts.", "-gifts."),
                    base.replace("gifts.", "a" * 64 + "."), base.replace("gifts.", "gifts.."),
                    base.replace("/g/", "/x/"), base.replace("/g/", "/g/../g/"),
                    base[:-1], base[:-2] + "/", base + "\n"):
            with self.subTest(url=url), self.assertRaises(ValueError):
                build_mail(ADULT, [{**MIA, "url": url}])


if __name__ == "__main__":
    unittest.main()
