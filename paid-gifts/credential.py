"""Local delivery credential. Bound to this Windows user with DPAPI."""
import base64
import ctypes as c
from ctypes import wintypes as w
import hashlib
import os
from pathlib import Path
import secrets
import sys

STATE=Path(__file__).resolve().parents[1]/'.wonderpost'/'live-delivery'
KEY=STATE/'delivery.key.dpapi'

class Blob(c.Structure):
    _fields_=[('size', w.DWORD),('data',c.POINTER(c.c_ubyte))]


def protect(data, decrypt=False):
    if os.name!='nt':
        raise RuntimeError('Use the original Windows delivery account.')
    buf=(c.c_ubyte*len(data)).from_buffer_copy(data)
    src=Blob(len(data),buf)
    result=Blob()
    fn=c.windll.crypt32.CryptUnprotectData if decrypt else c.windll.crypt32.CryptProtectData
    if not fn(c.byref(src),None,None,None,None,1,c.byref(result)):
        raise RuntimeError('Cannot unlock private delivery data.')
    try:
        return c.string_at(result.data,result.size)
    finally:
        c.windll.kernel32.LocalFree(c.cast(result.data,w.LPVOID))


def key():
    raw=protect(KEY.read_bytes(),True)
    if len(raw)!=43:
        raise RuntimeError('Invalid delivery configuration.')
    return raw.decode('ascii')


if __name__=='__main__':
    if sys.argv[1:]==['--init'] and not KEY.exists():
        STATE.mkdir(parents=True,exist_ok=True)
        with KEY.open('xb') as f:
            f.write(protect(secrets.token_urlsafe(32).encode('ascii')))
    # Worker receives the verifier only, never a credential in the deployment command.
    print(hashlib.sha256(key().encode('ascii')).hexdigest())
