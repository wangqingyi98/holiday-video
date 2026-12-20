import base64
import json
from urllib.request import Request, urlopen


def send_keepsake(directory, order_id, recipient, key):
    attachments = []
    for filename in ("video.mp4", "certificate.pdf"):
        data = (directory / filename).read_bytes()
        attachments.append({
            "filename": "Wonderpost-" + filename,
            "content": base64.b64encode(data).decode("ascii"),
        })
    payload = {
        "from": "Wonderpost <onboarding@resend.dev>",
        "to": [recipient],
        "subject": "Wonderpost test - Your Christmas video and Nice List certificate",
        "text": "Your Christmas keepsake is ready. Open the attached MP4 video and printable PDF certificate. This is a test order. No money was charged.",
        "attachments": attachments,
    }
    request = Request("https://api.resend.com/emails", data=json.dumps(payload).encode(), headers={
        "Authorization": "Bearer " + key,
        "Content-Type": "application/json",
        "User-Agent": "Wonderpost-test/1",
        "Idempotency-Key": "wonderpost-test/" + order_id,
    })
    with urlopen(request, timeout=90) as response:
        return json.load(response)["id"]
