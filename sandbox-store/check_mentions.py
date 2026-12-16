"""Report Wonderpost links in locally saved HTML. Never posts or contacts a site."""
import argparse
from html.parser import HTMLParser
import json
from pathlib import Path
from urllib.parse import urlsplit


class Mentions(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.links = []
        self.anchor = None

    def handle_starttag(self, tag, attrs):
        if tag != "a":
            return
        self.anchor = None
        attr = dict(attrs)
        try:
            url = urlsplit((attr.get("href") or "").strip())
            if url.scheme not in ("https", "http", "") or url.username or url.password:
                return
            if url.hostname not in ("trywonderpost.com", "www.trywonderpost.com"):
                return
        except ValueError:
            return
        rel = set((attr.get("rel") or "").lower().split())
        # Never print arbitrary private paths, fragments or query strings.
        path = url.path or "/"
        public = path if path in ("/", "/call/", "/gift/") else "other"
        self.anchor = {
            "page": public, "rel": sorted(rel & {"nofollow", "sponsored", "ugc"}),
            "check_https": url.scheme == "http", "has_text": False
        }
        self.links.append(self.anchor)

    def handle_data(self, data):
        if self.anchor is not None and data.strip():
            self.anchor["has_text"] = True

    def handle_endtag(self, tag):
        if tag == "a":
            self.anchor = None


def analyze(html):
    parser = Mentions()
    parser.feed(html)
    parser.close()
    return parser.links


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("files", type=Path, nargs="+")
    for file in cli.parse_args().files:
        if file.suffix.lower() not in (".html", ".htm") or file.stat().st_size > 10_000_000:
            cli.error("Choose a saved HTML page under 10 MB")
        links = analyze(file.read_text(encoding="utf-8", errors="replace"))
        print(json.dumps({"file": file.name, "count": len(links), "links": links}, ensure_ascii=False))
