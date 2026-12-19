// Local-only. All provider traffic is intercepted.
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {generateKeyPairSync,verify,sign} from 'node:crypto'
import {pay,products,record,selection,sales} from './payments.mjs'
const sql=new DatabaseSync(':memory:')
const db={prepare(s){return {bind(...args){return {run:()=>sql.prepare(s).run(...args),first:()=>sql.prepare(s).get(...args)}},run:()=>sql.prepare(s).run(),all:()=>({results:sql.prepare(s).all()})}}}
const pair=generateKeyPairSync('rsa',{modulusLength:2048})
const env={FUNNEL:db,WAFFO_CHECKOUT_KEY:pair.privateKey.export({format:'der',type:'pkcs8'}).toString('base64')}
const origin='https://trywonderpost.com'
const run=(path,data,headers={})=>pay(new Request(origin+'/api/'+path,{method:'POST',body:JSON.stringify(data),headers:{origin,'content-type':'application/json',...headers}}),env)
let posted
globalThis.fetch=async(url,opts)=>{
  assert.equal(url,'https://api.waffo.ai/v1/actions/checkout/create-session')
  const h=new Headers(opts.headers)
  const sha=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(opts.body))).toString('base64')
  assert(verify('sha256',Buffer.from(['POST',new URL(url).pathname,h.get('X-Timestamp'),sha].join('\n')),pair.publicKey,Buffer.from(h.get('X-Signature'),'base64')))
  posted=JSON.parse(opts.body)
  assert.equal(h.get('X-Idempotency-Key'),posted.orderMerchantExternalId)
  return Response.json({data:{checkoutUrl:'https://pancake.waffo.ai/store/example/checkout/mock'}})
}
import {orderMetrics,validVisit} from './attribution.mjs'
assert(!validVisit({entry:'home',source:'private@example.org'}))
const single={visit:{source:'chatgpt',entry:'mia'},token:'1'.repeat(64),codes:['WB-11']}
const family={visit:{source:'pin6',entry:'home'},token:'2'.repeat(64),codes:['WB-11','WB-23']}
for(const codes of [[],['WB-11','WB-12'],['WB-99'],['Emma'],['WB-00'],['WB-11','WB-21','WB-31']])assert(!selection(codes))
assert.equal((await run('checkout',single,{origin:'https://example.org'})).status,403)
assert.equal((await run('checkout',{...single,codes:['WB-99']})).status,400)
assert.equal((await run('waffo',{}, {'x-waffo-signature':'t=123,v1=abc'})).status,401)
const state=async o=>(await (await run('payment-status',o)).json()).state
let idx=0
async function start(input){
  const response=await run('checkout',input)
  assert.equal(response.status,200)
  const p=products[selection(input.codes)],amount=(p.price/100).toFixed(2)
  assert.equal(posted.productId,p.id)
  const n=++idx
  return {mode:'prod',storeId:'STO_3H86uxwPqupHbX0tOJ8WBO',eventType:'order.completed',eventId:'EV_'+n,data:{
    orderMerchantExternalId:posted.orderMerchantExternalId,orderId:'ORD_'+n,paymentId:'PAY_'+n,
    paymentStatus:'succeeded',orderStatus:'completed',currency:'USD',amount,productName:p.title,orderMetadata:posted.metadata}}
}
const a=await start(single)
assert.equal((await start(single)).data.orderMerchantExternalId,a.data.orderMerchantExternalId)
assert.equal((await record(db,{...a,mode:'test'})).status,403)
assert.equal((await record(db,{...a,storeId:'other'})).status,403)
assert.equal(await state(single),'pending')
// Ephemeral public key overrides the SDK verifier in this offline process only.
process.env.WAFFO_WEBHOOK_PROD_PUBLIC_KEY=pair.publicKey.export({format:'pem',type:'spki'})
a.data.buyerEmail='parent+one@example.org'
const t=Date.now()
const sig=sign('sha256',Buffer.from(t+'.'+JSON.stringify(a)),pair.privateKey).toString('base64')
const headers={'x-waffo-signature':'t='+t+',v1='+sig}
assert.equal((await run('waffo',{...a,eventId:'altered'},headers)).status,401)
assert.equal((await run('waffo',a,headers)).status,200)
assert.equal((await run('waffo',a,headers)).status,200)
const metric=async event=>(await orderMetrics(db)).filter(r=>r.entry==='mia'&&r.source==='chatgpt'&&r.event===event).reduce((s,r)=>s+r.hits,0)
assert.equal(await metric('checkout'),1)
assert.equal(await metric('paid'),1)
assert.equal(await metric('usd_cents'),499)
assert(!JSON.stringify(posted).includes('chatgpt'))
delete process.env.WAFFO_WEBHOOK_PROD_PUBLIC_KEY
assert.equal(await state(single),'paid_review')
const list=async()=> (await (await sales(db)).json()).orders
assert.equal((await list())[0].email,a.data.buyerEmail)
assert.equal((await pay(new Request(origin+'/api/desk-sales'),env)).status,401)
assert.equal(JSON.stringify(await (await run('payment-status',single)).json()).includes('@'),false)
assert.equal((await run('checkout',single)).status,409)
await record(db,{...a,eventType:'refund.succeeded'});await record(db,a)
assert.equal(await state(single),'refunded')
assert.equal((await list())[0].email,null)
const b=await start(family)
b.data.amount='4.99'
await record(db,b)
assert.equal(await state(family),'check')
const c={...family,token:'3'.repeat(64)},ev=await start(c)
await record(db,{...ev,eventType:'refund.succeeded'});await record(db,ev)
assert.equal(await state(c),'refunded')
const d={...family,token:'4'.repeat(64)},ed=await start(d)
ed.data.listPrice={total:'8.79',subtotal:'7.99',taxAmount:'0.80'}
ed.data.chargedAmount='8.79'
ed.data.buyerEmail='family@example.org'
await record(db,ed)
assert.equal(await state(d),'paid_review')
assert.equal((await list()).find(x=>x.email===ed.data.buyerEmail).codes,d.codes.join(','))
const finalRows=await orderMetrics(db)
assert.equal(finalRows.filter(x=>x.source==='pin6'&&x.event==='usd_cents').reduce((a,x)=>a+x.hits,0),799)
assert.equal(finalRows.filter(x=>x.source==='pin6'&&x.event==='refunded').reduce((a,x)=>a+x.hits,0),1)
console.log('OK: signed checkouts, catalog, scope, webhook rejection, payment checks, retries, refunds, tax')

// Same name and same scene can never return a different language, even on retries.
for (const codes of [['WB-11-EN'],['WB-11-de'],['WB-11-JP'],['WB-11-DE','WB-12-DE'],
 ['WB-11','WB-23-ES'],['WB-11-ES','WB-23-DE'],['WB-11-DE\n'],['WB-11-ES '],
 ['WB-11-ES,WB-23-ES'],['WB-11-ZZ'],['WB-11-ES-DE']]) {
 assert(!selection(codes))
 assert.equal((await run('checkout',{...single,codes})).status,400)
}
const langRefs = new Set()
let pairCount=0
for (const locale of ['EN','ES','DE','JA']) {
 const suffix=locale==='EN'?'':'-'+locale
 const codes=Array.from({length:42},(_,i)=>'WB-'+(1+Math.floor(i/6))+(1+i%6)+suffix)
 for (const first of codes) {
   assert.equal(selection([first]),'single')
   for (const second of codes) {
     if (first[3]===second[3]) assert(!selection([first,second]))
     else {assert.equal(selection([first,second]),'family');pairCount++}
   }
 }
 for(const stock of [['WB-11'],['WB-11','WB-23']]){
   const item={token:'a'.repeat(64),codes:stock.map(k=>k+suffix),visit:{source:'google',entry:'call'}}
   const e=await start(item),ref=e.data.orderMerchantExternalId
   assert.equal(e.data.orderMetadata.selection,item.codes.join(','))
   assert.equal(ref.slice(0,-33),'WP-'+item.codes.map(c=>c.slice(3)).join('-'))
   assert.match(ref.slice(-33),/^-[a-f0-9]{32}$/)
   assert(ref.length<=128)
   assert(!langRefs.has(ref))
   langRefs.add(ref)
   const success=new URL(posted.successUrl)
   assert.equal(success.origin,origin)
   assert.equal(success.pathname,(locale==='EN'?'':'/'+locale.toLowerCase())+'/paid/')
   assert.equal(success.searchParams.get('r'),ref.slice(-32))
   const retry=await run('checkout',item)
   assert.equal(retry.status,200)
   assert.equal(posted.orderMerchantExternalId,ref)
   e.data.buyerEmail='test@example.org'
   assert.equal((await record(db,e)).status,200)
   assert.equal(await state(item),'paid_review')
   assert((await list()).some(o=>o.ord===e.data.orderId && o.codes===item.codes.join(',')))
   assert.equal((await run('checkout',item)).status,409)
   assert.equal((await record(db,{...e,eventType:'refund.succeeded'})).status,200)
   assert.equal(await state(item),'refunded')
 }
}
const wrongLang={...single,token:'b'.repeat(64),codes:['WB-11-JA']}
const evt=await start(wrongLang)
evt.data.orderMetadata.selection='WB-11'
await record(db,evt)
assert.equal(await state(wrongLang),'check')
assert.equal(pairCount,6048)
assert.equal(langRefs.size,8)
console.log('OK: 168 single + 6048 ordered family combinations, localized returns, retries, refunds and cross-language mismatch holds')
