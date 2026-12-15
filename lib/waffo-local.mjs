import {spawn,execFileSync} from 'node:child_process';
import {readFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createInterface} from 'node:readline';
import {openSandbox,reserve} from './waffo-test.mjs';
import {serverFor} from './waffo-server.mjs';

const root=resolve('.wonderpost','waffo');
mkdirSync(root,{recursive:true});
const config=JSON.parse(readFileSync('.wonderpost/waffo-test.json','utf8'));
const cli=resolve('.wonderpost/waffo-tools/node_modules/@waffo/pancake-cli/dist/index.js');
function run(args,input){
 const out=execFileSync(process.execPath,[cli,...args,'--json','--no-interactive'],
   {input,encoding:'utf8',timeout:30000,stdio:'pipe',windowsHide:true});
 const result=JSON.parse(out);
 if(!result.ok) throw Error('CLI failed');
 return result.data;
}
function guard(){
 const who=run(['whoami']);
 if(!who.authenticated||!who.environmentVerified||who.actualEnvironment!=='test')throw Error('Verified test login required');
 const p=run(['products','list','--type','onetime','--store-id',config.store]).items.find(i=>i.id===config.product);
 if(!p||p.status!=='active'||p.name!==config.title||!p.prices.some(i=>i.currency==='USD'&&i.priceInfo.amount==='4.99'))throw Error('Unexpected product');
}
guard();
const db=openSandbox(join(root,'test.sqlite'));
let key,currentUrl;
const resume=process.argv[2];
if(resume){
 if(!/^[0-9a-f-]{36}$/.test(resume)||!db.prepare('SELECT 1 FROM previews WHERE id=? AND store=? AND product=? AND order_id IS NULL').get(resume,config.store,config.product))throw Error('Invalid preview');
 currentUrl=JSON.parse(readFileSync(join(root,resume+'.json'),'utf8')).checkoutUrl;
}
function checkout(){
 if(currentUrl) return currentUrl;
 guard();
 const input=reserve(db,config,'Mia');
 const output=join(root,input.orderMerchantExternalId+'.json');
 try{
  run(['checkout','create','--file','-','--yes','--idempotency-key',input.orderMerchantExternalId,'--output',output],JSON.stringify(input));
 }catch(e){
  for(const buf of [e.stdout,e.stderr]){
   try{console.error('checkout error:',JSON.parse(buf).error.code)}catch{}
  }
  throw Error('Checkout unavailable');
 }
 const result=JSON.parse(readFileSync(output,'utf8'));
 const data=result.data??result;
 currentUrl=data.checkoutUrl;
 if(!currentUrl)throw Error('Missing private checkout URL');
 return currentUrl;
}
const server=serverFor(db,root,()=>key,checkout);
const listener=spawn(process.execPath,[cli,'listen','--store-id',config.store,'--forward-to','http://127.0.0.1:3196/webhooks/waffo-local','--events','order.completed','--json'],{windowsHide:true,stdio:['ignore','pipe','pipe']});
let started=false;
for(const stream of [listener.stdout,listener.stderr]){
 createInterface({input:stream}).on('line',line=>{
  let o;
  try{o=JSON.parse(line)}catch{return}
  if(o.error)console.error('listen:',o.error.code);
  if(o.data?.type==='ready' && o.data.listenerProtocol===2 && o.data.signingPublicKey){
    key=o.data.signingPublicKey;
    if(!started){
      started=true;
      server.listen(3196,'127.0.0.1',()=>console.log('Test listener ready on 3196'));
    }
  }
 });
}
listener.on('exit',code=>{key=null;console.log('Listener stopped',code);server.close();});
process.on('exit',()=>listener.kill());
process.on('SIGINT',()=>process.exit(0));
