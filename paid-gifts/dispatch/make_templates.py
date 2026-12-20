"""Generate deployable text/HTML using the same template as the desktop delivery tool."""
from pathlib import Path
import json
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mail import build_mail, _deadline
from stock_languages import LANGUAGES
from dispatch_stock import checked_captions


def template(count, language):
    expires = '2030-01-01T00:00:00Z'
    gifts = [{'name': 'Slot' + ch, 'url':'https://qa.example.workers.dev/g/'+ch*43+'/',
              'expiresAt':expires, 'lang':language} for ch in 'AB'[:count]]
    mail = build_mail('adult@example.com', gifts)
    def part(index):
        stamp = _deadline(expires)
        if language != 'en':
            stamp = stamp.replace(' at ', ' ')
        content = mail.get_payload(index).get_content().replace(stamp, '{{expiry}}')
        for i, gift in enumerate(gifts):
            content = content.replace(gift['name'], '{{name%d}}' % i).replace(gift['url'], '{{url%d}}' % i)
        if 'qa.example' in content or 'Slot' in content or content.count('{{expiry}}') != count:
            raise ValueError('Incomplete placeholders')
        return content
    return {'from':str(mail['From']), 'subject':str(mail['Subject']),
            'text':part(0), 'html':part(1)}


if __name__ == '__main__':
    # Private worker bundle only. No subtitles or test URLs go into Pages or Git.
    data = {'mail': {lang: [template(1, lang), template(2, lang)] for lang in ('en', *LANGUAGES)},
            'captions': checked_captions()}
    content = json.dumps(data, ensure_ascii=False, separators=(',', ':'))
    (HERE/'templates.json').write_text(content + '\n', encoding='utf-8', newline='\n')
