# Local sandbox order review

This guide covers the local Creem sandbox only. For live orders, use the [production delivery guide](../docs/DELIVERY-1220.md).

The loopback service on port 3186 checks Creem test payments. Completed, matching USD 4.99 payments create pending rows. No video generator runs. Existing sent rows are kept.

Keep the test key, product ID and optional test inbox in the ignored `.env.local` file. For Resend, store the key in `.wonderpost/resend.key`. Keep all order files out of Git. Start the configured sandbox with `python fulfillment/service.py`.

1. From the project root run `python fulfillment/review.py` to list pending orders locally. Keep names and messages private.
2. Review the video and PDF against the order and nickname. Use a separate private folder per order containing video.mp4 and certificate.pdf.
3. Only when test delivery is intended, run `python fulfillment/review.py --approve TEST_ORDER_ID --name "Oliver" --folder "PRIVATE_FOLDER"`. Use the actual test order ID and exact nickname. Approval queues delivery on the next payment check. The configured Resend test inbox receives attachments. Without a configured test inbox the service uses local Mailpit.
4. Check receipt separately. A sent flag indicates submission, not inbox delivery. The service checks approved file hashes before sending. A missing or changed file blocks sending and requires investigation.

Run `python fulfillment/test_review.py -v` from the project root with Python 3.11 or newer. These tests use fictional orders and simulated responses. They need no private configuration and send no email.

## Separate legacy Waffo test

`lib/waffo.test.mjs` still expects the old `cloudflare-site/public/gift/index.html` form. The live site redirects `/gift/` to the homepage. On a fresh checkout the legacy test returns HTTP 500 when it tries to load that missing file. To reproduce the original test, restore only that fixture from commit `746e7bf` in a disposable copy, then run `node --test lib/waffo.test.mjs`. Keep the old form out of the published site.
