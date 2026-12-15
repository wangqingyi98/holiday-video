import {spawn,execFileSync} from 'node:child_process';
import {readFileSync,mkdirSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createInterface} from 'node:readline';
import {openSandbox,reserve,reconcileTest,importCloudReceipt} from './waffo-test.mjs';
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
try{guard()}catch{throw Error('Unable to verify sandbox account and product')}
const db=openSandbox(join(root,'test.sqlite'));
const action=process.argv[2];
const cloudMode=['--cloud','--sync'].includes(action);
async function sync(){
 const {origin,token}=JSON.parse(readFileSync(join(root,'cloud.json'),'utf8'));
 if(!/^https:\/\/wonderpost-sandbox-inbox\.[a-z0-9-]+\.workers\.dev$/.test(origin))throw Error('Unexpected host');
 const pending=db.prepare('SELECT id FROM previews WHERE moment IS NOT NULL AND order_id IS NULL AND store=? AND product=?').all(config.store,config.product);
 for(const {id} of pending){
   const r=await fetch(origin+'/receipt',{method:'POST',redirect:'error',signal:AbortSignal.timeout(12000),
    headers:{authorization:'Bearer '+token,'X-Preview':id}});
   if(r.status===404)continue;
   if(!r.ok)throw Error('Cloud sync failed');
   importCloudReceipt(db,config,id,await r.json());
   console.log('Signed cloud payment received. Manual review required.');
 }
}
if(action==='--sync'){
 await sync();
 db.close();
 process.exit(0);
}
if(action==='--reconcile'){
 function readPages(args){
  const rows=[];
  for(let offset=0;offset<10000;offset+=100){
   const {items}=run([...args,'--limit','100','--offset',String(offset)]);
   rows.push(...items);
   if(items.length<100)return rows;
  }
  throw Error('Manual pagination required');
 }
 const orders=readPages(['orders','list','--type','onetime','--store-id',config.store]);
 const payments=readPages(['payments','list']);
 guard();
 const pending=db.prepare('SELECT id FROM previews WHERE moment IS NOT NULL AND order_id IS NULL AND store=? AND product=?').all(config.store,config.product);
 for(const {id} of pending){
  const order=orders.find(o=>o.orderMerchantExternalId===id);
  const payment=payments.find(p=>p.orderMerchantExternalId===id && p.orderId===order?.id && p.status==='succeeded');
  if(order && payment){
   const receipt=JSON.parse(readFileSync(join(root,id+'.json'),'utf8'));
   if(!(receipt.data??receipt).sessionId)throw Error('Missing sandbox checkout');
   reconcileTest(db,config,order,payment);
   console.log('Matched test order and payment. Manual review required.');
  }
 }
 db.close();
 process.exit(0);
}
if(action && action!=='--cloud')throw Error('Unknown action');
let key;
const pending=new Map();
function checkout(name,moment){
 guard();
 const choice=name+'-'+moment;
 const prev=pending.get(choice);
 if(prev && Date.now()-prev.time<300000 &&
    db.prepare('SELECT 1 FROM previews WHERE id=? AND order_id IS NULL').get(prev.id)) return prev.url;
 const input=reserve(db,config,name,moment);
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
 const currentUrl=data.checkoutUrl;
 if(!currentUrl)throw Error('Missing private checkout URL');
 pending.set(choice,{id:input.orderMerchantExternalId,url:currentUrl,time:Date.now()});
 return currentUrl;
}
const server=serverFor(db,root,()=>key,checkout);
if(cloudMode){
 key='cloud-only';
 await sync();
 server.listen(3196,'127.0.0.1',()=>console.log('Cloud sandbox checkout ready on 3196'));
 // Do not block the HTTP server while the CLI looks up missing payments.
 let checking=false;
 function reconcilePending(){
  if(checking || !db.prepare('SELECT 1 FROM previews WHERE moment IS NOT NULL AND order_id IS NULL AND store=? AND product=? LIMIT 1').get(config.store,config.product))return;
  checking=true;
  const job=spawn(process.execPath,[process.argv[1],'--reconcile'],{windowsHide:true,stdio:['ignore','inherit','ignore'],timeout:120000});
  job.on('error',()=>console.error('Could not start test reconciliation'));
  job.on('close',code=>{
   checking=false;
   if(code!==0)console.error('Test reconciliation failed; will retry');
  });
 }
 setInterval(reconcilePending,300000);
 const poll=async()=>{
  try{await sync()}catch{console.error('Cloud sync unavailable; will retry')}
  setTimeout(poll,30000);
 };
 setTimeout(poll,30000);
} else {
let listener,started=false,retries=0;
function connect(){
 if(retries)try{guard()}catch{console.error('Test session unavailable');server.close();return}
 listener=spawn(process.execPath,[cli,'listen','--store-id',config.store,'--forward-to','http://127.0.0.1:3196/webhooks/waffo-local','--events','order.completed','--json'],{windowsHide:true,stdio:['ignore','pipe','pipe']});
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
listener.on('exit',code=>{
 key=null;
 console.log('Listener stopped',code);
 if(retries++<4)setTimeout(connect,3000);
 else server.close();
});
}
connect();
process.on('exit',()=>listener?.kill());
process.on('SIGINT',()=>process.exit(0));
}
