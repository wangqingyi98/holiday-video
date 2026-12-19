"""Verified local stock for the three revoiced editions. Never issue a fallback."""
import hashlib
import json
from pathlib import Path
import re

HERE = Path(__file__).resolve().parent
STOCK = HERE.parent / ".wonderpost" / "stock" / "i18n-v2" / "review"
MANIFEST = HERE / "stock-v2-languages.json"
LANGUAGES = ("es", "de", "ja")
SKU = re.compile(r"(WB-[1-7][1-6])(?:-(ES|DE|JA))?")
TIMING = re.compile(r"00:00:([0-5][0-9])\.([0-9]{3}) --> 00:00:([0-5][0-9])\.([0-9]{3})")


def split_codes(codes, stock):
    if not isinstance(codes, (list, tuple)) or len(codes) not in (1, 2):
        raise ValueError("请核对库存选择码的数量。")
    parsed = [SKU.fullmatch(c) if isinstance(c, str) else None for c in codes]
    if not all(parsed) or len({p[2] for p in parsed}) != 1:
        raise ValueError("请核对完整选择码，家庭订单需使用同一种语言。")
    base = [p[1] for p in parsed]
    stock.validate_codes(base)
    return (parsed[0][2] or 'EN').lower(), base


def captions(raw):
    # Milliseconds, plain UTF-8 only. Deliver only this recipient's captions.
    blocks = raw.decode('utf-8-sig').strip().replace('\r\n', '\n').split('\n\n')
    if not blocks or blocks.pop(0) != "WEBVTT" or not 1 <= len(blocks) <= 40:
        raise ValueError("字幕头或条数异常。")
    result = []
    for block in blocks:
        timing, _, text = block.partition('\n')
        t = TIMING.fullmatch(timing)
        if (not t or not 1 <= len(text) <= 220 or any(c in text for c in ('<', '>', '\0', '\r'))):
            raise ValueError("字幕格式不正确。")
        a, b, c, d = map(int, t.groups())
        start, stop = a * 1000 + b, c * 1000 + d
        if not (result[-1][1] if result else 0) <= start < stop <= 35000:
            raise ValueError("字幕时间异常。")
        result.append([start, stop, text])
    return result


def localized_rows(language, base, stock, validate_file):
    if language not in LANGUAGES:
        raise ValueError("未知库存语言。")
    stock.validate_codes(base)
    index = json.loads(MANIFEST.read_text(encoding="utf-8"))
    rows, seen = [], set()
    for code in base:
        name, scene = stock.CHOICES[code]
        item = index[code + "-" + language.upper()]
        if (item.get("name"), item.get("scene"), item.get("language")) != (name, scene, language):
            raise ValueError("语言、名字或场景不匹配。")
        folder = STOCK / language / code
        assets = {"lang": language}
        for file, key in (("video.mp4", "video"), ("certificate.pdf", "card"), ("video.vtt", "cues")):
            path = folder / file
            if (not path.is_file() or path.is_symlink() or
                    path.resolve() != STOCK.resolve() / language / code / file):
                raise ValueError("找不到对应的多语言库存文件。")
            if key == "cues" and path.stat().st_size > 8192:
                raise ValueError("字幕文件过大。")
            blob = path.read_bytes() if key == "cues" else validate_file(path, key)
            digest = hashlib.sha256(blob).hexdigest()
            if digest != item.get(file) or digest in seen:
                raise ValueError("库存内容与验收记录不符，已停止交付。")
            seen.add(digest)
            assets[key] = captions(blob) if key == "cues" else blob
        rows.append((name, scene, assets))
    return rows
