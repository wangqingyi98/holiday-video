"""One desktop order -> private gift links and a draft. No automatic charge or send."""
import base64
from contextlib import contextmanager
import datetime as dt
from email import policy
import hashlib
import hmac
import json
import os
from pathlib import Path
import re
import sqlite3
import sys
import tempfile
import time

import requests

from credential import key, STATE
from mail import build_mail, valid_name
from stock_languages import localized_rows, split_codes

sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'fulfillment'))
import gift_pick as stock


HOST='https://wonderpost-delivery.reeeevw0722.workers.dev'
TTL_DAYS=30


def sha(data):
    return hashlib.sha256(data).hexdigest()


def signed_id(secret, purpose, order, n):
    raw=hmac.digest(secret.encode('ascii'),(purpose+':'+order).encode('ascii'),'sha256')
    return base64.urlsafe_b64encode(raw[:n]).decode().rstrip('=')


def order_key(order):
    if not isinstance(order,str) or not re.fullmatch('[A-Za-z0-9][A-Za-z0-9_-]{5,79}',order):
        raise ValueError('请填写 Waffo 正式订单号。')
    return sha(order.encode('ascii'))


def draft_path(ref):
    return STATE/'drafts'/(ref+'.eml')


@contextmanager
def locked():
    STATE.mkdir(parents=True,exist_ok=True)
    db=sqlite3.connect(STATE/'orders.sqlite',timeout=3)
    try:
        db.row_factory=sqlite3.Row
        db.execute('''CREATE TABLE IF NOT EXISTS orders
            (ref TEXT PRIMARY KEY, fingerprint TEXT, expires INTEGER, state TEXT, draft_hash TEXT)''')
        # Do not let two open windows issue or revoke the same order concurrently.
        db.execute('BEGIN IMMEDIATE')
        yield db
        db.commit()
    finally:
        db.close()


def validate_file(path,kind):
    limit=25 if kind=='video' else 5
    if (path.is_symlink() or not path.is_file() or
        path.suffix.lower()!=('.mp4' if kind=='video' else '.pdf') or
        not 16<path.stat().st_size<=limit*1024*1024):
        raise ValueError(f'请检查 {kind} 文件及大小，最大 {limit} MiB。')
    data=path.read_bytes()
    if not (data[4:8]==b'ftyp' if kind=='video' else data.startswith(b'%PDF-')):
        raise ValueError('文件内容与扩展名不符。')
    return data


def files_for(codes,custom):
    if custom is not None:
        if codes or not isinstance(custom,dict):
            raise ValueError('定制订单只能选择已审核的专属文件。')
        lang=custom.get('lang','en')
        if lang not in ('en','es','de','ja'):
            raise ValueError('请选择定制邮件和来电页面的语言。')
        name=custom.get('name','')
        if not isinstance(name,str) or not valid_name(name.strip(),lang):
            raise ValueError('定制仅使用名字或昵称，最长 24 字。日语订单也支持假名和汉字。')
        assets={k:validate_file(Path(custom[k]),k) for k in ('video','card')}
        if lang!='en':
            # The manually reviewed video may have arbitrary timing. Never reuse stock subtitles.
            assets.update(lang=lang,cues=[])
        return [(name.strip(),'custom',assets)]
    language, codes = split_codes(codes, stock)
    if language != 'en':
        return localized_rows(language, codes, stock, validate_file)
    manifest=json.loads(stock.MANIFEST.read_text(encoding='utf-8'))
    selected={code:stock.verified_pair(code,manifest) for code in codes}
    stock.check_distinct(codes,selected)
    rows=[]
    for code,pair in selected.items():
        data={}
        for path,expected in pair.items():
            kind='video' if path.suffix=='.mp4' else 'card'
            blob=validate_file(path,kind)
            if sha(blob)!=expected:
                raise ValueError('库存文件已变动，请重新核对。')
            data[kind]=blob
        rows.append((*stock.CHOICES[code],data))
    return rows


def call(method,path,secret,data=None,extra=None):
    # Never forward an operator credential across a redirect. Never echo a URL or response.
    headers={'User-Agent':'WonderpostDelivery/1.0','Authorization':'Bearer '+secret,**(extra or {})}
    for attempt in range(3):
        try:
            with requests.request(method,HOST+path,data=data,headers=headers,
                                  allow_redirects=False,timeout=(100,120)) as resp:
                status=resp.status_code
        except requests.RequestException:
            status=0
        if status==204:
            return
        if status not in (0,408,429,500,502,503,504,520,522,524):
            break
        if attempt<2:
            time.sleep(1+attempt)
    raise RuntimeError(f'交付服务未确认操作（{status or "网络异常"}）。核对后请使用原单号重试。')


def utc_time(stamp):
    return dt.datetime.fromtimestamp(stamp,dt.timezone.utc).isoformat().replace('+00:00','Z')


def prepare(order,rows,secret,expires):
    ident=signed_id(secret,'id',order,12)
    gifts=[]
    items=[]
    for i,(name,scene,assets) in enumerate(rows):
        token=ident+signed_id(secret,'gift'+str(i),order,20)
        gifts.append(dict(name=name,url=HOST+'/g/'+token+'/',expiresAt=utc_time(expires)))
        items.append(dict(name=name,scene=scene,hash=sha(token.encode()),
                          video=sha(assets['video']),card=sha(assets['card'])))
        if 'lang' in assets:
            gifts[-1]['lang']=assets['lang']
            items[-1].update(lang=assets['lang'],cues=assets['cues'])
    return '/manage/'+ident+'/',gifts,dict(items=items,expiresAt=utc_time(expires))


def issue(order,recipient,codes,*,custom=None,confirmed=False):
    if confirmed is not True:
        raise ValueError('必须由店主核对正式付款与文件后再放行。')
    ref=order_key(order)
    secret=key()
    rows=files_for(codes,custom)
    recipient=recipient.strip()
    fp=sha(json.dumps([recipient,[(n,s,sha(a['video']),sha(a['card'])) for n,s,a in rows]]).encode())
    if 'lang' in rows[0][2]:
        fp=sha(json.dumps([fp,[(a['lang'],a['cues']) for _,_,a in rows]],ensure_ascii=False).encode())
    now=int(time.time())
    with locked() as db:
        prior=db.execute('SELECT * FROM orders WHERE ref=?',(ref,)).fetchone()
        if prior:
            if prior['state'] in ('withdrawing','revoked') or prior['expires']<=now:
                raise ValueError('订单链接已撤销、正在撤销或已到期。')
            if prior['fingerprint']!=fp:
                raise ValueError('订单号已有不同的邮箱或文件记录，拒绝覆盖。')
        expiry=prior['expires'] if prior else now+TTL_DAYS*86400
        path,gifts,manifest=prepare(order,rows,secret,expiry)
        msg=build_mail(recipient,gifts)
        payload=json.dumps(manifest,ensure_ascii=False,separators=(',',':')).encode()
        if len(payload)>4096:
            raise ValueError('交付信息超出上限，请检查字幕。')
        dest=draft_path(ref)
        if prior and prior['state']=='ready' and dest.exists() and sha(dest.read_bytes())==prior['draft_hash']:
            return dest
        if not prior:
            db.execute("INSERT INTO orders VALUES(?,?,?,'staged',NULL)",(ref,fp,expiry))
    # Persist choice before contacting the Worker. Failed transfers resume with the same IDs and expiry.
    with locked() as db:
        record=db.execute('SELECT * FROM orders WHERE ref=?',(ref,)).fetchone()
        if record['state'] not in ('staged','ready') or record['expires']<=int(time.time()):
            raise ValueError('当前无法放行这笔订单。')
        for i,(_,_,files) in enumerate(rows):
            for kind in ('video','card'):
                blob=files[kind]
                call('PUT',path+f'file/{i}/{kind}',secret,blob,{'X-File-SHA256':sha(blob)})
        call('POST',path+'publish',secret,payload,{'Content-Type':'application/json'})
        msg['X-Unsent']='1'
        draft=msg.as_bytes(policy=policy.SMTP)
        dest.parent.mkdir(parents=True,exist_ok=True)
        with tempfile.NamedTemporaryFile(dir=dest.parent,delete=False) as f:
            f.write(draft)
        os.replace(f.name,dest)
        db.execute("UPDATE orders SET state='ready', draft_hash=? WHERE ref=?",(sha(draft),ref))
    return dest


def lookup(order):
    ref=order_key(order)
    with locked() as db:
        row=db.execute('SELECT * FROM orders WHERE ref=?',(ref,)).fetchone()
        if not row or row['state']!='ready' or row['expires']<=int(time.time()):
            raise ValueError('没有可用的草稿，或该订单已到期、撤销。')
        dest=draft_path(ref)
        if not dest.exists() or sha(dest.read_bytes())!=row['draft_hash']:
            raise ValueError('草稿缺失或内容变化，请用相同订单信息重新生成。')
        return dest


def revoke(order):
    ref=order_key(order)
    secret=key()
    with locked() as db:
        row=db.execute('SELECT * FROM orders WHERE ref=?',(ref,)).fetchone()
        if not row:
            raise ValueError('找不到该订单，请核对订单号。')
        if row['state']=='revoked':
            return
        db.execute("UPDATE orders SET state='withdrawing' WHERE ref=?",(ref,))
    call('DELETE','/manage/'+signed_id(secret,'id',order,12)+'/revoke',secret)
    with locked() as db:
        dest=draft_path(ref)
        if dest.exists() and sha(dest.read_bytes())==row['draft_hash']:
            dest.unlink()
        db.execute("UPDATE orders SET state='revoked' WHERE ref=?",(ref,))
