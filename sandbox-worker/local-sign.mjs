import {readFileSync} from 'node:fs';
import {testCheckout} from './checkout.mjs';
const read=file=>JSON.parse(readFileSync('.wonderpost/'+file+'.json','utf8'));
const {merchant,pin}=read('waffo/test-pin');
const {store,product,title}=read('waffo-test');
const {origin,token}=read('waffo/cloud');
if(!/^https:\/\/wonderpost-sandbox-inbox\.[a-z0-9-]+\.workers\.dev$/.test(origin))throw Error('Wrong sandbox');
const create=testCheckout({TEST_KEY:readFileSync(0,'utf8').trim(),TEST_MERCHANT:merchant,
 TEST_PIN:pin,STORE:store,PRODUCT:product,TITLE:title});
if(!create)throw Error('Invalid test pin');
for(const label of process.argv.slice(2)){
 if(!/^[a-z0-9-]{2,32}$/.test(label))throw Error('Invalid label');
 const {id}=read('waffo/trial-'+label);
 const call=body=>fetch(origin+'/admin/signing',{method:'POST',headers:{
   Authorization:'Bearer '+token,'X-Preview':id},body:JSON.stringify(body),redirect:'error',signal:AbortSignal.timeout(20000)});
 try{
  const pending=await call({});
  if(pending.status===204){console.log(label,'already ready');continue}
  if(pending.status!==200)throw Error('Not pending');
  const {recipient}=await pending.json();
  if(!/^[a-z0-9_+-]{1,48}@example[.]com$/.test(recipient))throw Error('Expected fictional recipient');
  const url=await create(id,recipient,origin);
  const result=await call({url});
  if(result.status!==204)throw Error('Attach failed');
  console.log(label,'test checkout ready');
 }catch(e){
  console.error(label,'failed',e.name,e.status, String(e.code||e.cause?.code||'').replace(/[^A-Z0-9_]/g,'').slice(0,35));
  process.exitCode=1;
 }
}
