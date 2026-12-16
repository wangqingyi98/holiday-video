"""Explicit opt-in rehearsal. Only the existing fictional sample pairs, no purchase and no email."""
from pathlib import Path
from email.parser import BytesParser
from email import policy
import json
import re
import secrets
import sys
import importlib.machinery
import importlib.util
import requests

import deliver as d

d.STATE=d.STATE.parent/'delivery-qa'
d.STATE.mkdir(exist_ok=True,parents=True)
s=d.STATE
adult='qa@example.com'
loader=importlib.machinery.SourceFileLoader('operator_desk',str(Path(__file__).with_name('desk.pyw')))
desk=importlib.util.module_from_spec(importlib.util.spec_from_loader(loader.name,loader))
loader.exec_module(desk)


def make(plan):
    work=s/plan
    work.mkdir(exist_ok=True)
    ref=work/'order'
    fresh = not ref.exists()
    if not fresh:
        with d.locked() as db:
            row=db.execute("SELECT state FROM orders WHERE ref=?", (d.order_key(ref.read_text()),)).fetchone()
        fresh=bool(row and row['state']=='revoked')
    if fresh:
        ref.write_text('SIM-'+secrets.token_hex(12))
    order=ref.read_text()
    custom=None
    codes=['WB-11']
    if plan=='family':
        codes.append('WB-23')
    if plan=='custom':
        codes=[]
        f=d.stock.REVIEW/'Avery-brave'
        custom={'name':'Avery','video':str(f/'video.mp4'),'card':str(f/'certificate.pdf')}
    dest=d.issue(order,adult,codes,custom=custom,confirmed=True)
    assert dest==d.lookup(order)
    assert dest==d.issue(order,adult,codes,custom=custom,confirmed=True)
    try:
        d.issue(order,'other@example.com',codes,custom=custom,confirmed=True)
    except ValueError:pass
    else:raise AssertionError('wrong adult allowed')
    desk.read_draft(dest,adult)
    msg=BytesParser(policy=policy.default).parsebytes(dest.read_bytes())
    body=msg.get_body(preferencelist=('html',)).get_content()
    calls=re.findall('href="(https://[^"]+/g/[A-Za-z0-9_-]{43}/)"',body)
    assert len(calls)==len(codes or [custom])
    (work/'calls.json').write_text(json.dumps(calls))
    (work/'message.html').write_text(body.replace('<head>', '<head><meta name="referrer" content="no-referrer">'),encoding='utf8')
    print(plan,'draft, desktop validation, protected reissue and duplicate guard OK',flush=True)
    for i,url in enumerate(calls):
        name,scene=d.stock.CHOICES[codes[i]] if codes else ('Avery','custom')
        headers={'User-Agent':'Mozilla/5.0'}
        det=requests.get(url+'details',headers=headers,timeout=25)
        assert det.status_code==200,det.status_code
        assert (det.json()['name'],det.json()['scene'])==(name,scene)
        folder=d.stock.REVIEW/(name+'-'+('brave' if custom else scene))
        for suffix,filename in [('download.mp4','video.mp4'),('card.pdf','certificate.pdf')]:
            res=requests.get(url+suffix,headers={**headers,'Range':'bytes=0-'},timeout=150)
            assert res.status_code==206 and 'attachment' in res.headers['Content-Disposition'], res.status_code
            assert d.sha(res.content)==d.sha((folder/filename).read_bytes())
        print(plan,name,scene,'MP4+PDF cloud hash verified',flush=True)


def withdraw(plan):
    folder=s/plan
    order=(folder/'order').read_text()
    d.revoke(order)
    urls=json.loads((folder/'calls.json').read_text())
    for url in urls:
        for suffix in ['details','card.pdf','download.mp4','video.mp4']:
            r=requests.get(url+suffix,headers={'User-Agent':'Mozilla/5.0'},timeout=20)
            assert r.status_code==404,r.status_code
    try:d.lookup(order)
    except ValueError:pass
    else:raise AssertionError('revoked draft still returned')
    print(plan,'all gift data and media withdrawn',flush=True)


if __name__=='__main__':
    assert sys.argv[1] in ['make','withdraw']
    for arg in sys.argv[2:]:
        assert arg in ('family','single','custom')
    def check(plan):
        try:
            (make if sys.argv[1]=='make' else withdraw)(plan)
            return True
        except Exception as e:
            import traceback
            print(plan,type(e).__name__,[(Path(f.filename).name,f.lineno) for f in traceback.extract_tb(e.__traceback__) if Path(f.filename).parent==Path(__file__).parent],flush=True)
            if isinstance(e,(RuntimeError,ValueError,AssertionError)) and 'http' not in str(e):
                print(str(e)[:100],flush=True)
            return False
    if not all(check(plan) for plan in sys.argv[2:]):sys.exit(1)
