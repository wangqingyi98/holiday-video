import {readFileSync,writeFileSync} from 'node:fs';

const gift=readFileSync('cloudflare-site/public/gift/catalog.js','utf8').replace(/^\uFEFF/,'');
const css=readFileSync('cloudflare-site/public/pages.css','utf8');
writeFileSync('sandbox-worker/catalog.generated.mjs',gift+'\nexport {giftNames,giftMessages};\nexport const css='+JSON.stringify(css)+';');
