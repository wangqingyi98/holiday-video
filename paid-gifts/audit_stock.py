"""Offline quality gate for the private 7 x 6 stock. No private paths in the report.

Windows, FFmpeg, numpy, PyMuPDF, Pillow and the original panel fonts.
Run from the repo root. Never edits a review file or grants human approval.
"""
import argparse
import hashlib
import io
import json
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'fulfillment'))
import gift_pick
import stock
import fitz
import numpy as np
from PIL import Image

VIDEO = 'video.mp4'
CARD = 'certificate.pdf'
RATE = 16000
FPS = 24


def require(condition, message):
    if not condition:
        raise ValueError(message)


def decode(source, target, frames):
    """Decode every frame, not just a thumbnail or the MP4 container."""
    cmd = [stock.ff, '-hide_banner', '-v', 'info', '-nostdin', '-xerror', '-threads', '2',
           '-y', '-i', str(source), '-map', '0:v:0', '-vf', 'scale=112:196:flags=area,format=gray',
           '-threads', '1', '-fps_mode', 'passthrough', '-f', 'rawvideo', str(target.with_suffix('.raw')),
           '-map', '0:a:0', '-ac', '1', '-ar', str(RATE), '-f', 'f32le', str(target.with_suffix('.f32'))]
    if frames == 840:
        cmd += ['-map', '0:v:0', '-vf', r'select=eq(n\,768)', '-frames:v', '1', '-threads',
                '1', str(target.with_suffix('.png'))]
    run = subprocess.run(cmd, stderr=subprocess.PIPE)
    text = run.stderr.decode(errors='replace')
    require(run.returncode == 0 and all(k in text for k in
            ('704x1232', '24 fps', 'Audio: aac', 'Video: h264')), 'decode/codec')
    if frames == 840:
        require('Duration: 00:00:35.00' in text, 'duration')
    require(target.with_suffix('.raw').stat().st_size == frames * 112 * 196, 'frame count')


def image_error(a, b):
    return np.abs(np.asarray(a, dtype=np.int16) - np.asarray(b)).mean()


def check_card(folder, end, name, scene):
    art = stock.panel(name, True, stock.MOMENTS[scene], stock.TITLES[scene])
    jpg = io.BytesIO()
    art.save(jpg, format='JPEG', quality=98)
    with fitz.open(folder / CARD) as pdf:
        require(len(pdf) == 1 and len(pdf[0].get_images()) == 1, 'PDF page count/image')
        data = pdf.extract_image(pdf[0].get_images()[0][0])['image']
        picture = Image.open(io.BytesIO(data)).convert('RGB')
        rendered = pdf[0].get_pixmap(matrix=fitz.Matrix(130 / 72, 130 / 72))
        page = Image.frombytes('RGB', (rendered.width, rendered.height), rendered.samples)
        require(page.size == picture.size == (704, 1232), 'PDF size')
        require(image_error(picture, Image.open(jpg)) < .15, 'PDF personalization')
        require(image_error(picture, page) < 1, 'PDF render')
        require(image_error(picture, Image.open(end).convert('RGB')) < 3, 'video end card')


def frames(key):
    return np.memmap(key.with_suffix('.raw'), dtype='u1', mode='r').reshape(-1, 196, 112)


def audio(key):
    return np.fromfile(key.with_suffix('.f32'), dtype='<f4').astype(np.float64)


def correlation(a, b):
    return np.sum(a * b) / np.sqrt(np.sum(a * a) * np.sum(b * b))


def check_one(code, batch, work, manifest):
    name, scene = gift_pick.CHOICES[code]
    key = f'{name}-{scene}'
    folder = batch / 'review' / key
    plan = stock.plan(name, scene)
    for path, expected in gift_pick.verified_pair(code, manifest).items():
        require(hashlib.sha256((folder / path.name).read_bytes()).hexdigest() == expected,
                'batch digest ' + path.name)
    for root in (folder, gift_pick.REVIEW / key):
        metadata = json.loads((root / 'review.json').read_text(encoding='utf-8'))
        require(metadata.get('clips') == plan and metadata.get('files') == manifest[key],
                'review mapping')
    src = work / code
    decode(folder / VIDEO, src, 840)
    check_card(folder, src.with_suffix('.png'), name, scene)
    v, a = frames(src), audio(src)
    require(abs(len(a) - 35 * RATE) <= 512, 'audio duration')
    require(np.max(np.abs(a)) < 1 and np.max(np.abs(a[30*RATE + 500:])) < .001,
            'peak or end silence')
    require(v[:720].mean(axis=(1, 2)).min() > 15, 'black frame')
    for i, clip in enumerate(plan):
        footage = v[i*240:(i+1)*240]
        distance = np.abs(footage.astype(np.int16) - frames(work / clip)).mean(axis=(1, 2))
        require(distance.max() < 2, 'misaligned picture ' + clip)
        samples = a[i*10*RATE:(i+1)*10*RATE]
        # The first 0.68s of brave and each segment edge are deliberately faded.
        span = slice(11200 if clip == 'brave' else 960, 158800)
        require(correlation(samples[span], audio(work / clip)[span]) >= .995,
                'wrong audio ' + clip)
        require(.025 < samples.std() < .25, 'speech level ' + clip)
    for seam, limit in [(240, 11), (480, 4)]:
        require(image_error(v[seam], v[seam-1]) < limit, f'cut at {seam // FPS}s')
    card = frames(src)[768]
    for num in range(732, 829):
        require(image_error(card, v[num]) < 2, 'unstable card')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('batch', type=Path, help='Wonderpost-42-v2, containing matched/ and review/')
    parser.add_argument('--report', type=Path, help='optional local JSON, excludes files and paths')
    args = parser.parse_args()
    manifest = json.loads(gift_pick.MANIFEST.read_text(encoding='utf-8'))
    require(set(manifest) == {f'{n}-{s}' for n, s in gift_pick.CHOICES.values()}, 'catalog')
    references = {clip for pair in gift_pick.CHOICES.values() for clip in stock.plan(*pair)}
    require(len(references) == 19, 'reference count')
    with tempfile.TemporaryDirectory(prefix='wp-audit-') as tmp, ThreadPoolExecutor(3) as pool:
        work = Path(tmp)
        def reference(clip):
            decode(args.batch / 'matched' / (clip + '.mp4'), work / clip, 240)
        list(pool.map(reference, sorted(references)))

        def inspect(code):
            try:
                check_one(code, args.batch, work, manifest)
                return code, 'ok'
            except Exception as exc:
                return code, str(exc) if type(exc) is ValueError and len(str(exc)) < 60 else type(exc).__name__

        result = dict(pool.map(inspect, gift_pick.CHOICES))
    for code, status in result.items():
        print(code, *gift_pick.CHOICES[code], status)
    passed = sum(value == 'ok' for value in result.values())
    print(f'Technical acceptance {passed}/42. Does not record a human sign-off.')
    if args.report:
        args.report.write_text(json.dumps(result, indent=2), encoding='utf-8')
    if passed != 42:
        sys.exit(1)
    gift_pick.check_all(manifest)


if __name__ == '__main__':
    main()
