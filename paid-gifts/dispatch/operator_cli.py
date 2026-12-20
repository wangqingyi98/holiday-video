"""Owner-only dispatch controls. Does not print addresses, IDs or private URLs."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
from threading import Lock
import time

import requests

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
sys.path[:0] = [str(HERE.parent), str(ROOT/'fulfillment')]
import credential
import gift_pick
if __package__:
    from . import dispatch_stock
else:
    import dispatch_stock

ORIGIN = 'https://wonderpost-dispatch.reeeevw0722.workers.dev'
OP = credential.STATE / 'dispatch.key.dpapi'
CONFIG = HERE / 'wrangler.jsonc'
PROGRESS_LOCK = Lock()


def owner():
    line = next(s for s in (ROOT/'.env.local').read_text(encoding='utf-8-sig').splitlines()
                if s.startswith('WONDERPOST_TEST_EMAIL='))
    value = line.partition('=')[2].strip().strip('"').strip("'")
    if not re.fullmatch(r'[A-Za-z0-9._+-]+@gmail\.com', value):
        raise ValueError('Missing owner Gmail')
    return value


def op_key():
    return credential.protect(OP.read_bytes(), True).decode('ascii')


def install(stage):
    # Secret material is passed through a pipe, never argv, logs or a JSON file.
    if stage == 'storage' and not OP.exists():
        credential.STATE.mkdir(parents=True, exist_ok=True)
        with OP.open('xb') as f:
            f.write(credential.protect(secrets.token_urlsafe(32).encode()))
    values = {'OP_HASH': hashlib.sha256(op_key().encode()).hexdigest()}
    if stage in ('delivery', 'owner-test'):
        mail = (ROOT/'.wonderpost/resend.key').read_text(encoding='utf-8-sig').strip()
        if not re.fullmatch(r're_[A-Za-z0-9_-]+', mail):
            raise ValueError('Bad email configuration')
        values.update(DELIVERY_KEY=credential.key(), RESEND_KEY=mail)
        values['TEST_TO_HASH'] = (hashlib.sha256(owner().encode()).hexdigest()
                                  if stage == 'owner-test' else 'disabled')
    wr = os.environ['WRANGLER_JS']
    run = subprocess.run(['node', wr, 'secret', 'bulk', '--config', str(CONFIG)],
                         input=json.dumps(values).encode(), capture_output=True, cwd=HERE,
                         timeout=180, env={**os.environ, 'CI':'true', 'WRANGLER_LOG':'error',
                                           'WRANGLER_SEND_METRICS':'false'})
    if run.returncode:
        codes = re.findall(rb'code:\s*(\d+)', run.stderr + run.stdout)
        raise RuntimeError('Secret configuration failed, codes ' + ','.join(c.decode() for c in codes))
    print('Configured encrypted bindings:', ', '.join(sorted(values)))


def request(path, method='POST', payload=None, timeout=120):
    headers = {'Authorization': 'Bearer ' + op_key()}
    if method == 'POST':
        headers['Content-Type'] = 'application/json'
        payload = json.dumps(payload or {}).encode()
    with requests.Session() as client:
        client.trust_env = False
        return client.request(method, ORIGIN+path, data=payload, headers=headers,
                              # requests applies the connect timeout to writes too.
                              timeout=(240 if method == 'PUT' else 15, timeout), allow_redirects=False)


def seed(code, manifest, verify):
    name, scene = gift_pick.CHOICES[code[:5]]
    pair = dispatch_stock.pair(code, manifest)
    for path, expected in pair.items():
        if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
            raise ValueError('Unverified local file')
        suffix = 'video' if path.name == 'video.mp4' else 'card'
        route = '/stock/'+code+'/'+suffix
        error = None
        for attempt in range(4):
            try:
                r = request(route, 'HEAD')
                if r.status_code == 404 and not verify:
                    data = path.read_bytes()
                    if hashlib.sha256(data).hexdigest() != expected:
                        raise ValueError('File changed')
                    r = request(route, 'PUT', data)
                    if r.status_code == 204:
                        r = request(route, 'HEAD')
                if (r.status_code == 200 and r.headers.get('X-File-SHA256') == expected and
                        int(r.headers.get('Content-Length', '0')) == path.stat().st_size):
                    error = None
                    break
                error = 'HTTP ' + str(r.status_code)
                if 400 <= r.status_code < 500 and r.status_code not in (408,429):
                    break
            except requests.RequestException as exc:
                error = 'transport ' + type(exc).__name__
            time.sleep(2**attempt)
        if error:
            with PROGRESS_LOCK:
                print('HOLD', code, suffix, error, flush=True)
            return False
    with PROGRESS_LOCK:
        print('VERIFIED', code, name, scene, flush=True)
    return True


def action(command, args):
    if command == 'install':
        return install(args.stage)
    if command in ('seed', 'verify'):
        manifest = dispatch_stock.indexes()
        dispatch_stock.checked_captions()
        allowed = [*gift_pick.CHOICES, *manifest[1]]
        codes = args.codes or allowed
        if len(set(codes)) != len(codes) or any(code not in allowed for code in codes):
            raise ValueError('Invalid SKU')
        with ThreadPoolExecutor(3) as pool:
            results = list(pool.map(lambda code: seed(code, manifest, command == 'verify'), codes))
        print('Verified', sum(results), 'of', len(codes))
        if not all(results):
            raise SystemExit(1)
        return
    payload = {}
    if command == 'draft':
        from getpass import getpass
        from recovery import prepare_draft
        order = getpass('Order ID (hidden): ').strip()
        recipient = getpass('Verified payment email (hidden): ').strip()
        draft = prepare_draft(order, recipient, request, checked=args.checked_unsent)
        print('Verified draft only. No email was sent. Opening the local recovery folder.')
        os.startfile(str(draft.parent))
        return
    if command == 'probe':
        payload = {'plan':args.plan, 'email':owner()}
    if command in ('inspect','hold','revoke'):
        from getpass import getpass
        payload = {'order':getpass('Order ID (hidden): ')}
    if command == 'enable':
        payload = {'confirm':args.confirm}
    result = request('/'+command, payload=payload)
    if not result.ok or result.status_code != 200:
        raise RuntimeError('No confirmation, HTTP '+str(result.status_code))
    data = result.json()
    # These endpoints only return aggregate counts / a finite set of phase and reason codes.
    print(json.dumps({k:v for k,v in data.items() if k in (
        'connected','live','active','configured','inventorySize','lastScan','alarmAt','stage','outcome','counts','reasons','sales',
        'reason','expires','receipt','attempts','revoked','issued','wait','slots','since','probeEnabled')},
        ensure_ascii=True, sort_keys=True))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    cmd = parser.add_subparsers(dest='command', required=True)
    cmd.add_parser('install').add_argument('stage', choices=['storage','owner-test','delivery'])
    for command in ('seed','verify'):
        cmd.add_parser(command).add_argument('codes', nargs='*')
    for command in ('status','inspect','pause','hold','revoke'):
        cmd.add_parser(command)
    cmd.add_parser('draft').add_argument('--checked-unsent', required=True, action='store_true',
        help='I verified the payment, recipient, no refund and no prior mail in the provider dashboard.')
    cmd.add_parser('probe').add_argument('plan', choices=['single','family'])
    cmd.add_parser('enable').add_argument('--confirm', required=True, choices=['new-paid-orders-only'])
    args = parser.parse_args()
    try:
        action(args.command, args)
    except RuntimeError as exc:
        raise SystemExit(str(exc)) from None
    except Exception as exc:
        raise SystemExit('Stopped safely: '+type(exc).__name__) from None


if __name__ == '__main__':
    main()
