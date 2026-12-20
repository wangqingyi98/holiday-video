# Wonderpost public deployment

正式发布使用 [四语言页面保护与 IndexNow 流程](../docs/SEO-PROTECTED-PAGES.md)。直接运行 Wrangler 不会触发保护或通知。

## 2026-12-20 · Current production handoff

Pages deployment `d7aef58a` serves the four-language storefront. The private dispatcher automatically handles new, verified standard orders created after 15:08:47 in Shanghai on December 20. Custom requests and exceptions still need staff review. Check [delivery status and the first real order](../docs/DELIVERY-1220.md) before any manual action. The payment ledger and delivery log serve different purposes. Keep the existing payment and attribution bindings intact.

## 2026-12-20 · Spanish, German and Japanese

Each language has six search pages and four policy pages. Keep localized videos and subtitles paired by name and language. The public directory contains the free calls, short name previews and two full samples for each language. Paid inventory stays private. Run `node check-localized.mjs` and `node check-language-ui.mjs` with the release checks. The browser tests intercept checkout and analytics requests. See [order handling](../docs/ORDERS-LIVE.md) for language suffixes.

---

The entries below describe earlier deployments. Use the current handoff above for fulfillment and sitemap counts.

## 2026-12-18 · Canonical Wonderpost homepage

Pages 65c5191c serves the gift builder at / only. Keep public/_redirects exact. Never redirect /gift/* as the player, CSS, scripts and media still live there. The sitemap contains six URLs including /compare/santa-calls/. The old duplicate-page instructions below are historical. Run node check-seo.mjs against both preview and production origins to check the redirects and query string preservation.


## 2026-12-17 · Live checkout with manual fulfillment

Production Pages 4d091458 runs 1463957. Preserve functions/, public/_routes.json, wrangler.toml with nodejs_compat, D1 FUNNEL (wp_sales) and the encrypted production binding WAFFO_CHECKOUT_KEY. Checkout and the Raw webhook at https://trywonderpost.com/api/waffo are restricted to the production host. Keep order.completed and refund.succeeded enabled. Never publish a static-only copy over this release.

From the repository root run `npm install --prefix cloudflare-site --no-save --no-package-lock --ignore-scripts @waffo/pancake-ts@0.30.0` before bundling. In cloudflare-site run `node check-payments.mjs` with Node 24 and `node check-checkout.mjs` with Chrome and playwright-core. Signed fixtures cover retries, invalid signatures, amount mismatches and refunds. Live checks reached both hosted checkouts without payment and confirmed rejection of invalid signatures. A successful live webhook and merchant email still need verification on the first sale. See [manual fulfillment](../docs/ORDERS-LIVE.md).

## 2026-12-17 · Gift builder on the apex

Production Pages release 3fb324aa from a2c014f, preview 42d23364, previous production 04faddf5. Both / and /gift/ serve the builder. Preserve the verification meta tag on / and keep common markup synchronized. CSS, scripts, clips, player and samples use /gift/ asset paths. Both pages canonicalize to /. The sitemap now has five canonical entries, with /gift/ kept available as a compatibility page. JavaScript handles old /#certificate and /#faq links. The watch-page timestamp patch is live. The sections below describe older deployments.

The production check covered 40 files including all 11 MP4 byte ranges (206), both watch pages and their VideoObject tags, the five-entry sitemap, www redirect and a missing URL (404). The preview served the full 11 MP4 files, which matched the local files byte for byte. No change to payments, private delivery, DNS or orders.

## 2026-12-17 · Discovery and watch pages

The current Pages production release is `04faddf5`, from `9c41c7e`. Preview `c9425f36` and production each passed the 40-file check. This included all 11 MP4 responses on the production domain with byte ranges, both caption tracks and posters, an intentional missing URL and the six sitemap entries. The previous release `ba8b745f` from `fe4f53f` updated the call, gift and certificate pages after preview `9d04db5d`. Neither release changed payments, the delivery service or DNS.

The local browser check in `check-watch.mjs` uses the same CHROME and PLAYWRIGHT_MODULE options as `check.mjs`. Set WATCH_ORIGIN to run only HTTP checks against a deployment. Both public videos were first published on 16 December. The timestamp update in `e01916a` passed locally after Search Console reported two non-critical date and time zone suggestions on each valid video. That patch still needs deployment. See [search checks](../docs/SEO-LOG.md).

## 2026-12-16 · Full samples and manual orders

Production deployment `6d09943f` on trywonderpost, source `c2fc6d0`. Preview `bc414206` and first production upload `d69387c4` used source `63ccd30`. Versioned script and style URLs fixed stale 10-second controls in returning browsers. The previous preview-only site was `d4bef814`. Rollback in Pages affects the site alone. To stop payments, deactivate the relevant Waffo products separately.

The public gift page plays two full 35-second samples. Free previews precede prices. Catalog requests use email codes for one or two children. Custom inquiries open a blank request without forwarding the draft. All three products have active, fixed-price hosted checkouts for the operator to send after confirming details. See [order handling](../docs/ORDERS-LIVE.md). No customer records, keys, checkout sessions or private stock are deployed.

Checked 40 layouts, both complete sample calls through letters, 42 catalog codes, duplicate sibling rejection, separate family selections, custom draft isolation, printing and 13 FAQ entries. Verified 33 public assets and routes, including video byte ranges, against the production domain. Confirmed both full controls in a returning browser and inspected all three order paths. No live charge was made.

The live [home page](https://trywonderpost.com/), [free call](https://trywonderpost.com/call/), [certificate maker](https://trywonderpost.com/nice-list-certificate/) and [gift preview](https://trywonderpost.com/gift/) run on Cloudflare Pages project **trywonderpost**. This project uses Direct Upload. A Git push alone leaves the live site unchanged.

## December 16, 2026 at 23:04 Beijing time

Production deployment `d4bef814-df36-432e-918e-c3dc399aa986` on main uses commit `d5c403c`. Preview `bc08d2cf` used the same 31 static files. The immediate rollback target for this release is `cc344d71-e1c9-4b1d-8f96-ee3d681beca7`. Use the project’s production history to select the prior version and recheck the public domain after rollback.

The public gift page now uses the afternoon builder design. Only the seven original 10-second name openings are included alongside the existing two public 20-second calls. The six themes change the script and letter. Family notes appear only in letters. Drafts never go to checkout or into the inquiry link. Prices are indicative. Keep private orders, credentials and full-length gift inventory outside the public folder.

The local browser suite checked 40 layouts, 42 scripts, a complete Oliver playback, letter printing, sibling drafts, custom previews, and both original demos. On the live site, two different sibling selections appeared in the review dialog. All 31 HTTP checks passed, including nine 206 responses for ranged video requests and the expected missing-page 404. Separate mobile Safari and physical printer checks remain outstanding.

## Previous release at 22:46

The previous deployment was `cc344d71-e1c9-4b1d-8f96-ee3d681beca7` on branch `main`, from commit `faab29f`. Preview `95b5dc7c` used the same 19 files. The earlier deployment was `e1b0f648-6953-4c21-a2a6-ea23e00b01b2`. For rollback, open the project’s production deployment history, choose that version, confirm the intended version and use Rollback. Check the public domain again afterward.

Visitors can play two fixed 20-second samples, make a browser-local certificate, download a 1500 × 2100 PNG, print the certificate, preview 42 scripts and view a fixed Avery letter. The planned gift includes a 35-second MP4 and a PDF letter. Checkout remains closed. The public site contains no sandbox endpoints, private stock or order data.

- From the repository root run `node cloudflare-site/check.mjs` with Playwright Core and Chromium installed. Set `PLAYWRIGHT_MODULE` to the location of playwright-core if it is outside the default resolution path. Set `CHROME` to the Chrome executable if needed. Optional `QA_DIR` saves screenshots outside the public folder.
- Local checks passed for eight pages at five screen sizes, all 42 script combinations, the letter image, email link, PNG dimensions, no network requests during certificate creation and one-page printing on A4 and US Letter. Both videos started and reached the certificate screen after a seek near the end. Physical printers and iPhone Safari were not tested in this release.
- Publish only `cloudflare-site/public`. Never upload the repository, CLI configuration, test files, credentials, receipts or fulfillment data. Check the asset list before each upload. Stage a preview on a non-production branch, then publish the same files on main. Keep the homepage Google verification tag and the original `#certificate` link.
- On the apex domain, all eight pages and the new gift assets returned 200. Both video range requests returned 206. A missing page returned 404. The www redirect kept the certificate path and query string. Sitemap and robots files matched the release. The live gift preview responded to Avery and Trying something new. The email link preserved its recipient, subject and generic body. No message was sent.

## Hosting and historical checks

Cloudflare manages proxied CNAMEs for the apex and www to trywonderpost.pages.dev. The zone redirect rule Wonderpost www to apex sends HTTPS www traffic to the same apex path and preserves query strings. The HTML canonical URLs, robots.txt and sitemap.xml use the apex. Keep the previous chatgpt.site snapshot separate until a migration is arranged.

Checks on 2026-12-13. Google Search Console verified the HTTPS apex property via HTML tag and read the sitemap with two discovered pages. Discovery does not establish indexing. Homepage and call page returned HTTP 200, both MP4 byte-range requests returned 206, a missing test path returned 404. No live checkout or email delivery in this release.

### Historical handoff on 2026-12-14

The public site includes /gift/, /privacy/, /terms/, /use/ and /refunds/. The planned USD 4.99 video and PDF gift is preview only. Checkout remains closed. The free demos and browser-local certificate are available.

All 15 public assets were compared against production. Nine matched directly. Six HTML pages matched after normalizing Cloudflare email protection markup. Keep mailto links in source. The sitemap lists the homepage, /call/ and /gift/.

Inbound support forwarding was confirmed by the owner. Production outbound email, rights clearance, merchant eligibility and public payment-triggered fulfillment remain unverified. Sandbox evidence does not authorize live payments. Keep billing paused pending the owner's decision.
