import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPairSync,sign} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdirSync,mkdtempSync,readFileSync,writeFileSync,readdirSync,rmSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {serverFor} from './waffo-server.mjs';
import {openSandbox,reserve} from './waffo-test.mjs';

test('Signed sandbox payment, isolated manual review and local delivery',async t=>{
 mkdirSync('.wonderpost',{recursive:true});
 const data=mkdtempSync(resolve('.wonderpost','test-'));
 const root=join(data,'waffo');
 mkdirSync(root);
 const db=openSandbox(join(root,'test.sqlite'));
 const {publicKey,privateKey}=generateKeyPairSync('rsa',{modulusLength:2048,publicKeyEncoding:{type:'spki',format:'pem'}});
 const config={product:'prd',store:'sto',title:'Santa'};
 const input=reserve(db,config,'Oliver','brave');
 const event={mode:'test',storeId:'sto',eventId:'test',eventType:'order.completed',
   data:{orderStatus:'completed',paymentStatus:'succeeded',amount:'4.99',chargedAmount:'4.99',currency:'USD',
   paymentId:'p1',orderId:'o1',productName:'Santa',orderMetadata:input.metadata,orderMerchantExternalId:input.orderMerchantExternalId}};
 const server=serverFor(db,root,()=>publicKey,(name,moment)=> {
  assert.deepEqual([name,moment],['Oliver','brave']);
  return 'https://pancake.waffo.ai/test';
 });
 t.after(()=>{server.close();db.close();rmSync(data,{recursive:true,force:true})});
 await new Promise(done=>server.listen(0,'127.0.0.1',done));
 const base='http://127.0.0.1:'+server.address().port;
 const post=async(e,stamp=Date.now(),tamper=false)=>{
  const body=JSON.stringify(e);
  const sig=sign('RSA-SHA256',Buffer.from(stamp+'.'+body),privateKey).toString('base64');
  return (await fetch(base+'/webhooks/waffo-local',{method:'POST',body:body+(tamper?' ':''),
   headers:{'x-waffo-signature':'t='+stamp+',v1='+sig}})).status;
 };
 assert.equal((await fetch(base+'/checkout',{method:'POST'})).status,404);
 const landing=await fetch(base+'/checkout');
 assert.equal(landing.status,200);
 assert.equal(landing.headers.get('referrer-policy'),'same-origin');
 assert.match(await landing.text(),/Open test checkout/);
 const select=body=>fetch(base+'/checkout',{method:'POST',headers:{origin:base},body:new URLSearchParams(body),redirect:'manual'});
 for(const bad of ['','name=Mia','name=Mia&moment=no','name=../&moment=help','name=Mia&name=Liam&moment=help'])
  assert.equal((await select(bad)).status,422);
 const redirect=await select('name=Oliver&moment=brave');
 assert.ok(!JSON.stringify(input).includes('Oliver'));
 assert.equal(redirect.status,303);
 assert.equal(redirect.headers.get('location'),'https://pancake.waffo.ai/test');
 assert.equal(await post(event,Date.now(),true),400);
 assert.equal(await post(event,Date.now()-3600000),400);
 for(const change of [{mode:'prod'},{storeId:'other'},{eventType:'refund.succeeded'}])
  assert.equal(await post({...event,...change}),422);
 for(const change of [{amount:'5.00'},{currency:'JPY'},{paymentStatus:'pending'},{orderMetadata:{}},{productName:'other'},{orderMerchantExternalId:'other'}])
  assert.equal(await post({...event,data:{...event.data,...change}}),422);
 assert.equal(db.prepare('SELECT count(*) AS n FROM delivery').get().n,0);
 assert.equal(await post(event),204);
 assert.equal(await post(event),204);
 assert.equal(await post({...event,data:{...event.data,orderId:'o2'}}),409);
 const other=reserve(db,config,'Oliver','brave');
 assert.equal(await post({...event,data:{...event.data,orderMetadata:other.metadata,orderMerchantExternalId:other.orderMerchantExternalId}}),409);
 const rows=db.prepare('SELECT * FROM delivery').all();
 assert.equal(rows.length,1);
 const {token,preview}=rows[0];
 const get=name=>fetch(base+'/download/'+token+'/'+name);
 assert.equal((await get('video.mp4')).status,404);
 const folder=join(data,'stock','v2','review','Oliver-brave');
 mkdirSync(folder,{recursive:true});
 const files={'video.mp4':'1234ftyp01234567890','certificate.pdf':'%PDF-123456789012345'};
 for(const [name,stub] of Object.entries(files))writeFileSync(join(folder,name),stub);
 const approve=`from pathlib import Path
import sys,json
from waffo_local import CATALOG,process,fingerprint
base=Path(sys.argv[1])
try:
 process(base,'o1')
except ValueError as exc:
 assert "Stock files" in str(exc)
else:
 raise AssertionError('wrong gift accepted')
CATALOG['Oliver-brave']=json.loads(fingerprint(Path(sys.argv[2])))
process(base,'o1')
process(base,'o1')`;
 execFileSync('python',['-c',approve,data,folder],{cwd:'fulfillment'});
 assert.equal(readdirSync(join(root,'outbox')).length,1);
 for(const name of Object.keys(files)){
  const res=await get(name);
  assert.equal(res.status,200);
  assert.ok(Buffer.from(await res.arrayBuffer()).equals(readFileSync(join(folder,name))));
 }
 writeFileSync(join(root,'files',preview,'video.mp4'),'tampered');
 assert.equal((await get('video.mp4')).status,404);
 db.exec('UPDATE delivery SET expires=0');
 assert.equal((await get('certificate.pdf')).status,404);
});
