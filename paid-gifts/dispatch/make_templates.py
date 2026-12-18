"""Generate deployable text/HTML using the same template as the desktop delivery tool."""
from pathlib import Path
import json
import sys

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from mail import build_mail, _deadline


def template(count):
    expires = '2030-01-01T00:00:00Z'
    gifts = [{'name': 'Slot' + ch, 'url':'https://qa.example.workers.dev/g/'+ch*43+'/',
              'expiresAt':expires} for ch in 'AB'[:count]]
    mail = build_mail('adult@example.com', gifts)
    def part(index):
        content = mail.get_payload(index).get_content().replace(_deadline(expires), '{{expiry}}')
        for i, gift in enumerate(gifts):
            content = content.replace(gift['name'], '{{name%d}}' % i).replace(gift['url'], '{{url%d}}' % i)
        if 'qa.example' in content or 'Slot' in content:
            raise ValueError('Incomplete placeholders')
        return content
    return {'from':str(mail['From']), 'subject':str(mail['Subject']),
            'text':part(0), 'html':part(1)}


if __name__ == '__main__':
    content = json.dumps([template(1), template(2)], ensure_ascii=False, separators=(',', ':'))
    (HERE/'templates.json').write_text(content + '\n', encoding='utf-8', newline='\n')
