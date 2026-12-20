"""Validate the accepted inventory before building a bundle or writing private storage."""
import hashlib
import json
from pathlib import Path
import sys

HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE.parent), str(HERE.parents[1] / 'fulfillment')]
import gift_pick
import stock_languages as local

EN_PIN = '0aa368226d61c51b8b0937ed62fca98b91252a579fbf2ad9b720ad7cb42d92d3'
LOCAL_PIN = 'd296268d4928b30156696971affd2258f98da9d8177655d51d46102cbedb7806'


def checked_index(file, pin):
    index = json.loads(file.read_text(encoding='utf-8'))
    raw = json.dumps(index, sort_keys=True, separators=(',', ':')).encode()
    if hashlib.sha256(raw).hexdigest() != pin:
        raise ValueError('Inventory changed. Re-run full acceptance first.')
    return index


def indexes():
    en = checked_index(gift_pick.MANIFEST, EN_PIN)
    other = checked_index(local.MANIFEST, LOCAL_PIN)
    if len(en) != 42 or len(other) != 126:
        raise ValueError('Unexpected catalog size')
    for lang in local.LANGUAGES:
        for base, (name, scene) in gift_pick.CHOICES.items():
            item = other[base + '-' + lang.upper()]
            if (item['language'], item['name'], item['scene']) != (lang, name, scene):
                raise ValueError('Language, name or scene mismatch')
    return en, other


def asset(code, index, filename):
    item = index[code]
    base = code[:5]
    path = local.STOCK / item['language'] / base / filename
    if not path.is_file() or path.is_symlink() or path.resolve() != local.STOCK.resolve() / item['language'] / base / filename:
        raise ValueError('Invalid inventory path')
    return path, item[filename]


def checked_captions():
    _, other = indexes()
    result = {}
    for code in other:
        path, expected = asset(code, other, 'video.vtt')
        raw = path.read_bytes()
        if len(raw) > 8192 or hashlib.sha256(raw).hexdigest() != expected:
            raise ValueError('Incorrect captions for ' + code)
        result[code] = local.captions(raw)
    return result


def pair(code, manifest):
    en, other = manifest
    if code in gift_pick.CHOICES:
        return gift_pick.verified_pair(code, en)
    return dict(asset(code, other, filename) for filename in ('video.mp4', 'certificate.pdf'))
