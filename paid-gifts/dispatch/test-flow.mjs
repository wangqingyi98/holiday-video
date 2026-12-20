// The storefront signs/validates local fixtures using a throwaway key. No provider access.
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {generateKeyPairSync,sign,randomUUID,randomBytes} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {Engine} from './engine.mjs'
import {digest,locations,checked,catalog} from './gift.mjs'
import {pay,products} from '../../cloudflare-site/payments.mjs'
import {orderMetrics} from '../../cloudflare-site/attribution.mjs'
import {fileURLToPath} from 'node:url'

const now=()=>Math.floor(Date.now()/1000)
const ledger=new DatabaseSync(':memory:')
function prepare(q,args=[]){
  const stmt=ledger.prepare(q)
  return {bind:(...args)=>prepare(q,args),first:()=>stmt.get(...args),run:()=>stmt.run(...args),
    all:()=>({results:stmt.all(...args)})}
}
const db={prepare},queue=new DatabaseSync(':memory:')
const sql={exec:(s,...a)=>({toArray:()=>queue.prepare(s).all(...a)})}
const keys=generateKeyPairSync('rsa',{modulusLength:2048})
process.env.WAFFO_WEBHOOK_PROD_PUBLIC_KEY=keys.publicKey.export({format:'pem',type:'spki'})
const paymentEnv={FUNNEL:db,WAFFO_CHECKOUT_KEY:keys.privateKey.export({format:'der',type:'pkcs8'}).toString('base64')}
const shop='https://trywonderpost.com'
let posted
globalThis.fetch=async (url,opts)=>{
  assert.equal(url,'https://api.waffo.ai/v1/actions/checkout/create-session')
  posted=JSON.parse(opts.body)
  return Response.json({data:{checkoutUrl:'https://pancake.waffo.ai/store/example/checkout/mock'}})
}
async function webhook(event,valid=true){
  const raw=JSON.stringify(event),t=Date.now()
  const sig=sign('sha256',Buffer.from(t+'.'+raw),keys.privateKey).toString('base64')
  const req=new Request(shop+'/api/waffo',{method:'POST',body:raw+(valid?'':' '),
    headers:{'x-waffo-signature':'t='+t+',v1='+sig}})
  const r=await pay(req,paymentEnv)
  assert.equal(r.status,valid?200:401)
}
const refund=async ev=>webhook({...ev,eventType:'refund.succeeded',eventId:'RF_'+randomUUID()})
let n=0
async function checkout(codes=['WB-11']){
  const plan=codes.length===2?'family':'single',p=products[plan]
  const token=randomBytes(32).toString('hex'),amount=(p.price/100).toFixed(2)
  const visit={entry:plan==='single'?'mia':'home',source:plan==='single'?'chatgpt':'pin6'}
  const r=await pay(new Request(shop+'/api/checkout',{method:'POST',headers:{
    origin:shop,'content-type':'application/json','cf-connecting-ip':'192.0.2.'+(++n)},
    body:JSON.stringify({codes,token,visit})}),paymentEnv)
  assert.equal(r.status,200)
  return {mode:'prod',storeId:'STO_3H86uxwPqupHbX0tOJ8WBO',eventType:'order.completed',eventId:'EV_'+randomUUID(),data:{
    orderMerchantExternalId:posted.orderMerchantExternalId,orderId:'ORD_'+randomUUID(),paymentId:'PAY_'+randomUUID(),
    paymentStatus:'succeeded',orderStatus:'completed',currency:'USD',amount,productName:p.title,productId:p.id,
    buyerEmail:'adult@example.org',orderMetadata:posted.metadata}}
}
const id=ev=>ev.data.orderId
const uid=()=>randomBytes(32).toString('base64url')
const localKey=uid()
const py=spawnSync(process.env.PYTHON||'python',['-c',
  "import json,sys,deliver; print(json.dumps(deliver.prepare('sample_123',[('Mia','help',dict(video=b'v',card=b'c')),('Liam','turns',dict(video=b'x',card=b'z'))] ,'q'*43,2000000000)[1]))"],
  {cwd:fileURLToPath(new URL('../',import.meta.url)),encoding:'utf8'})
assert.equal(py.status,0)
assert.deepEqual((await locations('q'.repeat(43),'sample_123',2)).links,JSON.parse(py.stdout).map(g=>g.url))
const sent=new Map(),responses=new Map()
let failure='',inflight,attempts=0
const transport=async (url,opts)=>{
  assert.equal(opts.redirect,'manual')
  if(url.startsWith('https://api.resend.com/emails/')){
    const receipt=url.split('/').at(-1)
    return Response.json({id:receipt,last_event:responses.get(receipt)||'delivered'})
  }
  assert.equal(url,'https://api.resend.com/emails')
  attempts++
  const k=opts.headers['Idempotency-Key']
  assert(/^wp-gift-v2\/[a-f0-9]{64}$/.test(k))
  if(failure==='busy')return new Response(null,{status:429})
  if(failure==='denied')return new Response(null,{status:403})
  if(inflight)await inflight()
  if(!sent.has(k))sent.set(k,{body:opts.body,id:randomUUID()})
  assert.equal(sent.get(k).body,opts.body)
  if(failure==='lost')throw Error('lost response')
  return Response.json({id:sent.get(k).id})
}
const env={FUNNEL:db,DELIVERY_KEY:localKey,RESEND_KEY:'re_fixture',STOCK:{},DELIVERY:{},LIVE:'off'}
let clock=now(),dbClock=clock
ledger.function('unixepoch',()=>dbClock)
const restart=()=>new Engine(sql,env,()=>clock,transport)
let e=restart()

const fixtures=new Map()
for(const [code,item] of Object.entries(catalog))for(const kind of ['video','card']){
  const bytes=new TextEncoder().encode('test fixture, no private stock: '+code+'-'+kind)
  fixtures.set(code+'/'+kind,bytes)
  item[kind]=await digest(bytes)
}
let missing='',corrupt='',onPublish,withdrawals=0,partial=0,breakTransfer=false
env.STOCK={idFromName:n=>n,get:code=>({fetch:async (path,opts)=>{
  const kind=path.split('/').at(-1)
  const slot=code+'/'+kind
  if(slot===missing)return new Response(null,{status:404})
  const bytes=fixtures.get(slot)
  const data=corrupt===slot?bytes.slice(1):bytes
  return new Response(opts.method==='HEAD'?null:data,{headers:{
    'X-File-SHA256':await digest(bytes),'Content-Length':String(bytes.length)}})
}})}
const published=new Map()
env.DELIVERY={fetch:async (url,opts)=>{
  const path=new URL(url).pathname
  if(path.startsWith('/manage/')){
    assert.equal(opts.headers.Authorization,'Bearer '+localKey)
    const [, ,k,kind]=path.split('/')
    if(kind==='revoke'){
      withdrawals++
      published.delete(k)
    }else if(kind==='publish'){
      published.set(k,JSON.parse(opts.body))
      if(onPublish)await onPublish()
    }else{
      partial++
      if(breakTransfer && path.endsWith('/1/card'))return new Response(null,{status:503})
    }
    return new Response(null,{status:204})
  }
  const token=path.split('/')[2]
  const spec=published.get(token.slice(0,16))
  if(!spec)return new Response(null,{status:404})
  const hash=await digest(token)
  const item=spec.items.find(i=>i.hash===hash)
  if(!item)return new Response(null,{status:404})
  if(path.endsWith('/details'))return Response.json({name:item.name,scene:item.scene,
    expiresAt:spec.expiresAt,lang:item.lang,cues:item.cues})
  return new Response(null,{headers:{'Content-Type':path.endsWith('pdf')?'application/pdf':'video/mp4','Content-Length':'67'}})
}}
const old=await checkout(),pending=await checkout()
await webhook(old)
await e.tick()
assert.equal(sent.size,0)
await assert.rejects(e.enable('new-paid-orders-only'))
env.LIVE='on'
await e.enable('new-paid-orders-only')
dbClock++
clock=dbClock+10 // force a fast Worker clock while payments arrive in the same DB second
await webhook(pending)
await e.tick()
assert(!e.job(id(old))&&!e.job(id(pending)))
assert.deepEqual({...((await e.status()).sales)},{verified:2,preCutover:2,flagged:0,refunded:0})
async function submit(codes,edit){
  const order=await checkout(codes)
  if(edit)edit(order.data)
  await webhook(order)
  await e.admit(await e.read(id(order)))
  return order
}
async function processOrder(order){await e.process(id(order));return e.inspect(id(order))}
const one=await checkout()
await webhook(one,false)
assert.equal(await e.read(id(one)),undefined)
await webhook(one)
await webhook(one)
const totals=async()=>JSON.stringify(await orderMetrics(db))
const before=await totals()
await e.tick()
assert.equal(e.inspect(id(one)).stage,'untracked')
dbClock+=2
await e.tick()
assert.equal(e.inspect(id(one)).stage,'accepted')
assert.equal(e.inspect(id(one)).slots,2)
assert.deepEqual({...((await e.status()).sales)},{verified:3,preCutover:2,flagged:0,refunded:0})
await Promise.all([processOrder(one),processOrder(one)])
await webhook(one)
await e.tick()
assert.equal(sent.size,1)
assert.equal(before,await totals())
const family=['WB-23','WB-76']
const two=await submit(family,d=>{
  d.listPrice={subtotal:'7.99',taxAmount:'0.80',total:'8.79'}
  d.chargedAmount='8.79'
})
const fmetrics=await totals()
await Promise.all([processOrder(two),processOrder(two)])
assert.equal(e.inspect(id(two)).slots,4)
assert.equal(sent.size,2)
const both=JSON.parse([...sent.values()][1].body)
assert.equal((both.html.match(/href=/g)||[]).length,6)
assert(both.text.includes('Avery')&&both.text.includes('Liam'))
assert.equal(fmetrics,await totals())
assert.equal((await orderMetrics(db)).find(r=>r.source==='pin6'&&r.event==='usd_cents').hits,799)
await refund(two)
await webhook(two)
await e.admit(await e.read(id(two)))
await e.tick()
assert(e.inspect(id(two)).revoked)
assert.equal((await orderMetrics(db)).find(r=>r.source==='pin6'&&r.event==='usd_cents').hits,0)
for(const change of [
  {amount:'0.01'},{currency:'EUR'},{paymentStatus:'pending'},{orderStatus:'new'},
  {productId:'custom'},{productName:'Custom'},{chargedAmount:'9.99'},{buyerEmail:null},
  {buyerEmail:'two@example.org,other@example.org'},{buyerEmail:'a..b@example.org'},
  {buyerEmail:'adult@example.org\r\nBCC: other@example.org'},{orderMetadata:{selection:'WB-76'}}
]){
  const o=await submit(undefined,d=>Object.assign(d,change))
  assert.equal((await processOrder(o)).stage,'manual')
}
const sample=await e.read(id(one))
for(const change of [{plan:'custom'},{plan:'family'},{codes:'WB-21'},
  {plan:'family',codes:'WB-11,WB-12'},{event:null},{payment:null},{state:'pending'}]){
  assert.throws(()=>checked({...sample,...change}))
}
for(const type of ['missing','corrupt']){
  const order=await submit(family)
  if(type==='missing')missing='WB-76/card'
  else corrupt='WB-76/card'
  const result=await processOrder(order)
  assert.equal(result.stage,'manual')
  assert.equal(result.reason,'inventory')
  assert.equal(result.slots,type==='missing'?0:3)
  missing=corrupt=''
}
assert.equal(sent.size,2)
const part=await submit(family)
breakTransfer=true
const incomplete=await processOrder(part)
assert.equal(incomplete.slots,3)
assert.equal(incomplete.stage,'retry')
assert.equal(sent.size,2)
clock+=31
breakTransfer=false
e=restart()
assert.equal((await processOrder(part)).stage,'accepted')
assert.equal(e.inspect(id(part)).slots,4)
assert.equal(sent.size,3)

const interrupted=await submit()
failure='lost'
assert.equal((await processOrder(interrupted)).stage,'retry')
const count=attempts
e=restart()
await processOrder(interrupted)
assert.equal(attempts,count)
clock+=31
failure=''
assert.equal((await processOrder(interrupted)).stage,'accepted')
assert.equal(sent.size,4)
assert.equal(attempts,count+1)
const bounced=e.job(id(interrupted))
responses.set(bounced.receipt,'bounced')
await e.checkReceipt(bounced.ord)
assert.equal((await processOrder(interrupted)).stage,'manual')
assert(e.inspect(bounced.ord).receipt)
assert.equal(attempts,count+1)
const preRefund=await checkout()
await refund(preRefund)
await webhook(preRefund)
await e.admit(await e.read(id(preRefund)))
assert.equal((await processOrder(preRefund)).stage,'manual')
const middle=await submit()
onPublish=()=>refund(middle)
const mid=await processOrder(middle)
assert.equal(mid.stage,'revoked')
assert.equal(sent.size,4)
onPublish=null
const race=await submit()
inflight=()=>refund(race)
const last=await processOrder(race)
assert.equal(last.stage,'revoked')
assert(last.receipt)
inflight=null
const exhausted=await submit()
failure='busy'
for(const delay of [31,121,601]){
  assert.equal((await processOrder(exhausted)).stage,'retry')
  clock+=delay
}
assert.equal((await processOrder(exhausted)).stage,'manual')
assert.equal((await processOrder(exhausted)).attempts,4)
failure='denied'
const bad=await submit()
assert.equal((await processOrder(bad)).stage,'manual')
failure=''
const contact=await digest('adult@example.org')
await assert.rejects(e.handoff(id(bad),contact)) // outstanding lease
clock+=181
await assert.rejects(e.handoff(id(bad),await digest('other@example.org')))
await assert.rejects(e.handoff(id(interrupted),contact)) // bounced but a receipt exists
await assert.rejects(e.handoff(id(one),contact)) // already accepted
const draft=await e.handoff(id(bad),contact)
assert.deepEqual(draft,{codes:['WB-11'],expires:e.job(id(bad)).expires})
assert.equal(e.inspect(id(bad)).stage,'manual')
await refund(bad)
await assert.rejects(e.handoff(id(bad),contact))
const stopped=await submit()
e.hold(id(stopped),'operator')
assert.equal((await processOrder(stopped)).stage,'manual')
await assert.rejects(e.handoff(id(stopped),contact))
const changed=await submit()
ledger.prepare("UPDATE wp_delivery_contact SET email='new@example.org' WHERE ord=?").run(id(changed))
assert.equal((await processOrder(changed)).reason,'order-changed')
const cutoff=await submit()
e.pause()
assert.equal((await processOrder(cutoff)).reason,'paused')
await e.tick()
assert.equal(sent.size,5)
assert.equal((await e.read(id(one))).state,'paid_review')
assert.equal((await e.read(id(race))).state,'refunded')
// Larger than the sales desk's display limit, all rows share one timestamp.
const bulk=ledger.prepare("INSERT INTO wp_sales(ref,plan,codes,created,bucket,state,ord,changed) VALUES(?,'single','WB-11',?,'batch','check',?,?)")
env.LIVE='on'
dbClock=clock
await e.enable('new-paid-orders-only')
const batchStamp=e.flag().since+1
for(let i=0;i<215;i++)bulk.run('WP-11-'+i.toString(16).padStart(32,'0'),batchStamp,'BULK_'+i,batchStamp)
dbClock+=3
let pages=0
while(await e.scan())assert(++pages<12)
assert.equal(e.one("SELECT count(*) n FROM jobs WHERE ord LIKE 'BULK_%' AND stage='manual'").n,215)
assert.equal(sent.size,5)
dbClock+=3
clock=dbClock
for(const lang of ['en','es','de','ja']){
  const suffix=lang==='en'?'':'-'+lang.toUpperCase()
  for(const base of [['WB-11'],['WB-23','WB-76']]){
    const codes=base.map(c=>c+suffix)
    const paid=await submit(codes)
    const metrics=await totals(),previous=sent.size
    await webhook(paid)
    const success=await processOrder(paid)
    assert.equal(success.stage,'accepted')
    assert.equal(success.slots,2*codes.length)
    const body=JSON.parse([...sent.values()].at(-1).body)
    assert.equal(body.to[0],paid.data.buyerEmail)
    assert(body.html.includes('<html lang="'+lang+'">'))
    const actions=[...body.html.matchAll(/href="([^"]+)"/g)].map(m=>m[1])
    assert.equal(new Set(actions).size,3*codes.length)
    for(const [i,code] of codes.entries()){
      assert(body.text.includes(catalog[code].name))
      assert.equal(new URL(actions[i*3]).hash,lang==='en'?'':'#'+lang)
      assert(actions.slice(i*3,i*3+3).every(s=>body.text.includes(s)))
    }
    await processOrder(paid)
    assert.equal(sent.size,previous+1)
    assert.equal(await totals(),metrics)
    await refund(paid)
    await e.admit(await e.read(id(paid)))
    await e.cancel(id(paid))
    assert.equal(e.inspect(id(paid)).revoked,true)
  }
}
for(const codes of [['WB-11-JA','WB-23-ES'],['WB-11','WB-23-DE'],['WB-11-ES','WB-12-ES'],['WB-11-FR']]){
  assert.throws(()=>checked({...sample,codes:codes.join(','),plan:codes.length===2?'family':'single',
    ref:'WP-'+codes.map(c=>c.slice(3)).join('-')+'-'+'f'.repeat(32)}))
}
const mismatch=await submit(['WB-11-ES'])
onPublish=()=>{[...published.values()].at(-1).items[0].lang='de'}
assert.equal((await processOrder(mismatch)).reason,'link-mismatch')
const wrongCues=await submit(['WB-11-JA','WB-23-JA'])
onPublish=()=>{[...published.values()].at(-1).items[1].cues=[]}
assert.equal((await processOrder(wrongCues)).reason,'link-mismatch')
onPublish=null
assert.equal(sent.size,13)
e.pause()
console.log('All four languages, single + family from checkout through signed payment, links, refunds and attribution passed. Wrong language and missing cues held.')
console.log('Read-only manual recovery and 215 equal-timestamp exceptions passed.')
console.log('Signed storefront → private dispatcher passed. Price, tax, contact, product and state guards, legacy exclusion, duplicates, partial family + restart, lost receipt, refund races, pause and attribution.')
