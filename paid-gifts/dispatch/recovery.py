"""Rebuild a held order's existing draft locally. No upload, send or lifetime extension."""
from email import policy
import os
import tempfile
import time

import requests

import deliver


def require(value):
    if not value:
        raise ValueError('Manual handoff verification failed')


def prepare_draft(order, recipient, request, *, checked=False):
    require(checked is True)
    ref = deliver.order_key(order)
    payload = {'order': order, 'contactHash': deliver.sha(recipient.encode('utf-8'))}

    def confirm():
        response = request('/handoff', payload=payload)
        require(response.status_code == 200)
        result = response.json()
        require(type(result.get('expires')) is int and result['expires'] > time.time())
        require(isinstance(result.get('codes'), list))
        return result

    state = confirm()
    rows = deliver.files_for(state['codes'], None)
    _, gifts, manifest = deliver.prepare(order, rows, deliver.key(), state['expires'])
    draft = deliver.build_mail(recipient, gifts)
    # The service might have failed before publish, or the links may have
    # been removed. Never use an inferred URL without checking the actual files.
    with requests.Session() as client:
        client.trust_env = False
        for gift, item in zip(gifts, manifest['items'], strict=True):
            def fetch(part):
                res = client.get(gift['url'] + part, allow_redirects=False, timeout=(15, 90))
                require(res.status_code == 200)
                return res
            details = fetch('details').json()
            require(details.get('expiresAt') == gift['expiresAt'])
            require(details.get('name') == item['name'] and details.get('scene') == item['scene'])
            require(details.get('lang') == item.get('lang') and details.get('cues') == item.get('cues'))
            for suffix, kind in [('download.mp4', 'video'), ('card.pdf', 'card')]:
                require(deliver.sha(fetch(suffix).content) == item[kind])
    require(confirm() == state)
    draft['X-Unsent'] = '1'
    dest = deliver.STATE / 'recovery' / ref / 'gift.eml'
    dest.parent.mkdir(parents=True, exist_ok=True)
    content = draft.as_bytes(policy=policy.SMTP)
    with tempfile.NamedTemporaryFile(dir=dest.parent, delete=False) as output:
        output.write(content)
    try:
        os.replace(output.name, dest)
    finally:
        if os.path.exists(output.name):
            os.unlink(output.name)
    return dest
