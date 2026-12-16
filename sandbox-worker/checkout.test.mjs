import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash,generateKeyPairSync,randomUUID,randomBytes} from 'node:crypto';
import {testCheckout,paymentChange,saveChange} from './checkout.mjs';
import {shop,initShop} from './shop.mjs';

const digest=s=>createHash('sha256').update(s).digest('hex');
const origin='https://example.org';
const files=['video.mp4','certificate.pdf'];
const config={STORE:'store',TITLE:'Santa',PRODUCT:'PROD_'+'x'.repeat(22)};

test('Sandbox SDK signs one checkout per confirmed selection, isolates receipts and revokes downloads', async t=>{
 const db=new DatabaseSync(':memory:');
 t.after(()=>db.close());
 const sql={exec(query,...args){
  const rows=db.prepare(query).all(...args.map(a=>a instanceof ArrayBuffer?new Uint8Array(a):a));
  return {toArray:()=>rows};
 }};
 const ctx={storage:{transactionSync(fn){
  db.exec('BEGIN');
  try{const result=fn();db.exec('COMMIT');return result}
  catch(error){db.exec('ROLLBACK');throw error}
 }}};
 initShop(sql);
 db.exec('CREATE TABLE receipts(preview TEXT PRIMARY KEY, ord TEXT UNIQUE, payment TEXT UNIQUE, event TEXT UNIQUE, received INTEGER)');
 const key=generateKeyPairSync('rsa',{modulusLength:2048}).privateKey.export({type:'pkcs8',format:'pem'});
 const env={...config,TEST_MERCHANT:'MER_'+'a'.repeat(22),TEST_KEY:key};
 assert.equal(testCheckout(env),null);
 let simulateTimeout=false;
 const calls=[];
 const checkout=testCheckout({...env,TEST_PIN:digest(key)},async (url,options)=>{
  calls.push({url,body:JSON.parse(options.body),headers:options.headers});
  if(simulateTimeout)throw Error('Simulated connection lost');
  return Response.json({data:{checkoutUrl:'https://pancake.waffo.ai/test/'+calls.length}});
 });
 const manifest={};
 async function order(name,moment,email,signer=checkout){
  const id=randomUUID(), invite=randomBytes(16).toString('hex'),ticket=randomBytes(32).toString('hex');
  const headers={Origin:origin,Cookie:'__Host-preview='+invite};
  const request=(path,body,extra={})=>shop(new Request(origin+path,{
   headers:{...headers,...extra},method:body===undefined?'GET':'POST',body
  }),sql,ctx,signer,manifest);
  const admin=(path,body='',extra)=>request('/admin/'+path,body,{'X-Preview':id,...extra});
  const post=(path,values={})=>request(path,new URLSearchParams({id,...values}));
  assert.equal((await admin('invite',JSON.stringify({invite:digest(invite)}))).status,204);
  assert.equal((await post('/buy',{name,moment,email})).status,303);
  const choice=name+'-'+moment;
  manifest[choice]=Object.fromEntries(files.map(f=>[f,digest(choice+f)]));
  const event={mode:'test',storeId:config.STORE,eventId:'evt-'+id,eventType:'order.completed',
    data:{buyerEmail:email,orderId:'order-'+id,paymentId:'payment-'+id,orderStatus:'completed',
     paymentStatus:'succeeded',amount:'4.99',currency:'USD',productName:config.TITLE,
     orderMerchantExternalId:id,orderMetadata:{product:config.PRODUCT,preview_id:id}}};
  return {id,post,admin,event,choice,approve:()=>admin('approve','',{'X-Ticket-Hash':digest(ticket)}),
   download:f=>request('/d/'+ticket+'/'+f),status:async()=> (await admin('status')).json()};
 }
 const a=await order('Emma','help','alice@example.com');
 const b=await order('Oliver','brave','bob@example.com');
 const c=await order('Mia','effort','carol@example.com');
 assert.equal(calls.length,0);
 assert.equal((await c.post('/cancel')).status,200);
 assert.equal((await c.post('/confirm')).status,410);
 assert.equal((await c.download(files[0])).status,404);
 assert.equal((await b.post('/confirm',{id:a.id})).status,409);
 assert.equal((await a.post('/buy',{name:'Mia',moment:'help',email:'alice@example.com'})).status,409);
 await Promise.all([a.post('/confirm'),a.post('/confirm')]);
 assert.equal((await a.post('/confirm')).status,303);
 assert.equal((await b.post('/confirm')).status,303);
 assert.equal(calls.length,2);
 for(const [index,o] of [a,b].entries()){
  const {url,headers,body}=calls[index];
  assert.ok(url.endsWith('/v1/actions/checkout/create-session'));
  assert.equal(headers['X-Idempotency-Key'],o.id);
  assert.ok(headers['X-Signature']);
  assert.equal(body.metadata.preview_id,o.id);
  assert.equal(body.buyerEmail,o.event.data.buyerEmail);
  assert.equal(body.lockBuyerEmail,true);
  assert.equal((await o.approve()).status,409);
  assert.equal((await o.download(files[0])).status,404);
 }
 const notify=e=>saveChange(sql,paymentChange(e,config));
 assert.equal(paymentChange({...a.event,mode:'prod'},config),null);
 assert.equal(notify({...a.event,data:{...a.event.data,buyerEmail:'bob@example.com'}}),false);
 assert.ok(notify(a.event));
 assert.ok(notify(a.event));
 assert.equal((await b.status()).paid,false);
 assert.ok(notify(b.event)); // missing notification replayed through the same validated path
 for(const o of [a,b]){
  const status=await o.status();
  assert.equal(status.recipient,o.event.data.buyerEmail);
  assert.equal(status.pendingReview,true);
  assert.equal((await o.admin('file','wrong',{'X-File':files[0]})).status,422);
  for(const f of files)assert.equal((await o.admin('file',o.choice+f,{'X-File':f})).status,204);
  assert.equal((await o.download(files[0])).status,404);
  const first=await (await o.approve()).json();
  assert.ok(first.expires);
  assert.deepEqual(await (await o.approve()).json(),first);
  assert.equal((await o.admin('approve','',{'X-Ticket-Hash':digest('other')})).status,409);
  for(const f of files)assert.equal(await (await o.download(f)).text(),o.choice+f);
 }
 assert.equal(db.prepare('SELECT count(*) n FROM receipts').get().n,2);
 const retry=await order('Avery','tidy','dave@example.com');
 simulateTimeout=true;
 assert.equal((await retry.post('/confirm')).status,503);
 assert.equal((await retry.post('/confirm')).status,409);
 sql.exec('UPDATE trials SET started=started-31 WHERE id=?',retry.id);
 simulateTimeout=false;
 assert.equal((await retry.post('/confirm')).status,303);
 assert.equal(calls.length,4);
 assert.equal(calls[2].headers['X-Idempotency-Key'],retry.id);
 assert.equal(calls[3].headers['X-Idempotency-Key'],retry.id);
 assert.deepEqual(calls[2].body,calls[3].body);
 assert.ok(notify({...retry.event,eventType:'refund.succeeded'}));
 assert.ok(notify(retry.event));
 assert.equal((await retry.status()).paid,false);
 const refund={...a.event,eventType:'refund.succeeded'};
 assert.ok(notify(refund));
 assert.ok(notify(refund));
 assert.ok(notify(a.event));
 assert.equal((await a.status()).paid,false);
 assert.equal((await a.approve()).status,409);
 for(const f of files)assert.equal((await a.download(f)).status,404);
 assert.equal((await b.download(files[0])).status,200);
 sql.exec('UPDATE gifts SET expires=0 WHERE id=?',b.id);
 for(const f of files)assert.equal((await b.download(f)).status,404);
 const local=await order('Mia','help','local@example.com',null);
 const attach=url=>local.admin('signing',JSON.stringify({url}));
 assert.equal((await attach()).status,409);
 assert.equal((await local.post('/confirm')).status,303);
 assert.equal((await local.post('/confirm')).status,303);
 assert.equal((await local.post('/cancel')).status,409);
 assert.deepEqual(await (await attach()).json(),{recipient:'local@example.com'});
 assert.equal((await attach('https://invalid.example/')).status,400);
 const endpoint='https://pancake.waffo.ai/test/abc';
 assert.equal((await attach(endpoint)).status,204);
 assert.equal((await attach()).status,204);
 assert.equal((await attach(endpoint+'2')).status,409);
 assert.ok(notify(local.event));
 assert.equal((await attach()).status,409);
});
