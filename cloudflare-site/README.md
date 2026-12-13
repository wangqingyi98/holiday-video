# Wonderpost public deployment

Production: https://trywonderpost.com/ and https://trywonderpost.com/call/

Cloudflare Pages project **trywonderpost**, Direct Upload. Publish only the contents of public/ (index.html at archive root). Never upload the repository root, app, secrets, receipts or fulfillment data. Git pushes do not trigger a deployment.

For updates, create a ZIP of the nine public files including call/index.html. Open Workers & Pages → trywonderpost → Create deployment → Production. Upload the complete archive, check the file list, then deploy. Keep the Google verification meta tag in the homepage. Use the previous successful production deployment for rollback.

Cloudflare manages proxied CNAMEs for the apex and www to trywonderpost.pages.dev. The zone redirect rule Wonderpost www to apex sends HTTPS www traffic to the same apex path and preserves query strings. Both HTML canonical URLs, robots.txt and sitemap.xml use the apex. Keep the previous chatgpt.site snapshot separate until a migration is arranged.

2026-12-13 checks: Google Search Console verified the HTTPS apex property via HTML tag and read the sitemap with two discovered pages. Discovery does not establish indexing. Homepage and call page returned HTTP 200, both MP4 byte-range requests returned 206, a missing test path returned 404. No live checkout or email delivery in this release.
