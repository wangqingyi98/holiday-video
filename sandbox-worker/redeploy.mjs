// Run at repository root, using the existing sandbox credentials. Never print a bearer token.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const {store,product,title}=JSON.parse(readFileSync('.wonderpost/waffo-test.json','utf8'));
const {token,origin}=JSON.parse(readFileSync('.wonderpost/waffo/cloud.json','utf8'));
if(!/^[0-9a-f]{64}$/.test(token)||!store||!product||!title||!origin)throw Error('Sandbox config missing');
const hash=createHash('sha256').update('Bearer '+token).digest('hex');
const gift=readFileSync('cloudflare-site/public/gift/catalog.js','utf8').replace(/^\uFEFF/,'');
const css=readFileSync('cloudflare-site/public/pages.css','utf8');
writeFileSync('sandbox-worker/catalog.generated.mjs',gift+'\nexport {giftNames,giftMessages};\nexport const css='+JSON.stringify(css)+';');
const args=['.wonderpost/cf-tools/node_modules/wrangler/bin/wrangler.js','deploy',
 '--config','sandbox-worker/wrangler.jsonc','--var','ACCESS_HASH:'+hash,
 '--var','STORE:'+store,'--var','PRODUCT:'+product,'--var','TITLE:'+title];
if(process.argv.includes('--dry-run'))args.push('--dry-run');
const output=execFileSync(process.execPath,args,{encoding:'utf8',windowsHide:true});
if(!args.includes('--dry-run')&&!output.includes(origin))throw Error('Verify deployment origin');
console.log('Sandbox Worker '+(args.includes('--dry-run')?'build checked':'redeployed'));
