import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {day,example} from './policy.mjs'
import {service,hash} from './service.mjs'
import {handle} from './http.mjs'
import {demoHashes} from '../assets.mjs'

function local(t){
  const db=new DatabaseSync(':memory:')
  for(const file of ['schema.sql','documents.sql'])db.exec(readFileSync(new URL(file,import.meta.url),'utf8'))
  t.after(()=>db.close())
  return {prepare:q=>({bind:(...params)=>({
    first:async()=>db.prepare(q).get(...params),
    all:async()=>({results:db.prepare(q).all(...params)}),
    run:async()=>({meta:db.prepare(q).run(...params)})
  })})}
}
const video=async k=>{
  const data=Buffer.from(k.name+'-'+k.moment)
  return {video:data,hash:await hash(data)}
}
const pdf=async data=>Buffer.from('%PDF-1.4 '+JSON.stringify(data))
const id=()=>crypto.randomUUID()
const code=g=>g.path.split('/')[3]
function setup(t,extra={}){
  let clock=Date.now()
  const advance=n=>{clock+=n}
  const config={db:local(t),owner:'owner',stock:video,pdf,now:()=>clock,...extra}
  return {a:service(config),b:service(config),alien:service({...config,owner:'other'}),advance,config}
}
test('owner isolation, duplicate submissions, immutable order and race on family fulfillment',async t=>{
  const {a,b,alien}=setup(t)
  const data=example('family',id())
  const [o,other]=await Promise.all([a.reserve(data),b.reserve(data)])
  assert.equal(o.id,other.id)
  assert.equal(o.cents,799)
  assert.equal((await a.list()).length,1)
  assert.deepEqual(await alien.list(),[])
  await assert.rejects(alien.detail(o.id))
  await assert.rejects(a.reserve({...data,items:[...data.items].reverse()}))
  await assert.rejects(a.reserve({...data,cents:0}))
  await assert.rejects(a.pay(o.id,'wrong'))
  await Promise.all([a.pay(o.id,o.key),b.pay(o.id,o.key)])
  await Promise.all([a.finish(o.id),b.finish(o.id),b.drain()])
  const out=await a.detail(o.id)
  assert.equal(out.state,'ready')
  assert.equal(out.attempts,1)
  assert.equal(out.gifts.length,2)
  assert.notEqual(out.gifts[0].path,out.gifts[1].path)
  assert.equal(out.events.filter(e=>e.event==='ready').length,1)
  assert.equal((await a.gift(o.id,code(out.gifts[0]))).item.name,'Mia')
  assert.equal((await a.gift(o.id,code(out.gifts[1]))).item.name,'Avery')
  await assert.rejects(alien.gift(o.id,code(out.gifts[0])))
  assert(!JSON.stringify(await a.list()).includes('/gift/'))
  assert(!JSON.stringify(await a.list()).includes(o.key))
  await b.refund(o.id,o.key)
  await a.pay(o.id,o.key)
  assert.equal((await a.detail(o.id)).state,'refunded')
  for(const g of out.gifts)await assert.rejects(a.gift(o.id,code(g)))
})
test('hold and resume, two operators cannot release a note twice; quote never becomes a charge',async t=>{
  const {a,b}=setup(t)
  const o=await a.sample('review',id())
  assert.equal(o.state,'review')
  const held=await a.decide(o.id,'hold',o.version)
  await assert.rejects(b.decide(o.id,'approve',o.version))
  await assert.rejects(b.decide(o.id,'approve',held.version))
  const back=await a.decide(o.id,'resume',held.version)
  const approvals=await Promise.allSettled([a.decide(o.id,'approve',back.version),b.decide(o.id,'approve',back.version)])
  assert.equal(approvals.filter(r=>r.status==='fulfilled').length,1)
  const done=await a.finish(o.id)
  assert.equal(done.state,'ready')
  const encoded=(await a.gift(done.id,code(done.delivery.gifts[0]))).pdf.toString()
  assert.match(JSON.parse(encoded.slice(9)).lines.join(' '),/little sister/)
  const q=await a.sample('quote',id())
  await assert.rejects(a.decide(q.id,'quote',q.version,998))
  await assert.rejects(a.pay(q.id,q.key))
  await assert.rejects(a.decide(q.id,'approve',q.version))
  const quoted=await a.decide(q.id,'quote',q.version,1299)
  assert.equal(quoted.offer,1299)
  assert.equal(quoted.paid,false)
  assert.equal((await a.decide(q.id,'reopen',quoted.version)).offer,null)
})
test('wrong name clips and unconfirmed pronunciation hold the whole family, then manual retry',async t=>{
  let missing=true
  const {a}=setup(t,{stock:k=>k.name==='Avery'&&missing?null:video(k)})
  const data=example('family',id())
  data.items[0].confirmed=false
  const p=await a.reserve(data)
  const r=await a.pay(p.id,p.key)
  assert.equal(r.state,'review')
  await a.decide(p.id,'approve',r.version)
  const o=await a.finish(p.id)
  assert.equal(o.state,'blocked')
  assert.equal(o.fault,'inventory')
  assert(!o.delivery)
  missing=false
  await a.decide(p.id,'retry',o.version)
  const ready=await a.finish(p.id)
  assert.equal(ready.delivery.gifts.length,2)
  missing=true
  await assert.rejects(a.gift(p.id,code(ready.delivery.gifts[1])))
})
test('a concurrent refund wins even after first PDF starts',async t=>{
  const start=Promise.withResolvers(),wait=Promise.withResolvers()
  const {a,b}=setup(t,{pdf:async data=>{start.resolve();await wait.promise;return pdf(data)}})
  const o=await a.reserve(example('family',id()))
  await a.pay(o.id,o.key)
  const job=a.finish(o.id)
  await start.promise
  await b.refund(o.id,o.key)
  wait.resolve()
  assert.equal((await job).state,'refunded')
  assert.equal((await b.detail(o.id)).gifts,undefined)
})
test('missing pronunciation proof on a known recording is not auto-released',async t=>{
  const {a}=setup(t)
  const data=example('single',id())
  delete data.items[0].confirmed
  const p=await a.reserve(data)
  await a.pay(p.id,p.key)
  assert.equal((await a.finish(p.id)).state,'review')
  await assert.rejects(a.reserve({...example('single',id()),items:[{name:'Mia',moment:'help',confirmed:'yes'}]}))
})
test('stored PDFs survive later renderer changes and disappear atomically on refund',async t=>{
  let broken=false
  const {a,config}=setup(t,{pdf:async data=>{if(broken)throw Error('changed');return pdf(data)}})
  const order=await a.sample('family',id())
  broken=true
  const key=code(order.delivery.gifts[1])
  assert.match((await a.gift(order.id,key)).pdf.toString(),/Avery/)
  const stored=()=>config.db.prepare('SELECT documents FROM desk_orders WHERE id=?').bind(order.id).first()
  assert.equal(JSON.parse((await stored()).documents).length,2)
  await a.refund(order.id,order.key)
  assert.equal((await stored()).documents,null)
})
test('transient failures back off, attempts stop at three, cleanup revokes links and purges test records',async t=>{
  let bad=true
  const {a,advance}=setup(t,{pdf:async data=>bad?Buffer.from('bad'):pdf(data)})
  const o=await a.reserve(example('single',id()))
  await a.pay(o.id,o.key)
  const blocked=await a.finish(o.id,advance)
  assert.equal(blocked.state,'blocked')
  assert.equal(blocked.attempts,3)
  bad=false
  await a.decide(o.id,'retry',blocked.version)
  const good=await a.finish(o.id)
  const ticket=code(good.delivery.gifts[0])
  await a.gift(o.id,ticket)
  advance(7*day)
  await assert.rejects(a.gift(o.id,ticket))
  assert.equal((await a.detail(o.id)).state,'expired')
  advance(8*day)
  await a.cleanup()
  assert.equal(await a.byId(o.id),null)
})
test('abandoned lease recovers once, stale work cannot replace the new delivery',async t=>{
  const start=Promise.withResolvers(),wait=Promise.withResolvers()
  let n=0
  const {a,b,advance}=setup(t,{pdf:async data=>{if(++n===1){start.resolve();await wait.promise}return pdf(data)}})
  const o=await a.reserve(example('single',id()))
  await a.pay(o.id,o.key)
  const job=a.finish(o.id)
  await start.promise
  await b.drain()
  assert.equal((await b.detail(o.id)).state,'working')
  advance(61000)
  await b.drain()
  const next=await b.detail(o.id)
  assert.equal(next.state,'ready')
  wait.resolve()
  assert.deepEqual((await job).delivery.gifts,next.gifts)
  assert.equal((await a.detail(o.id)).events.filter(e=>e.event==='ready').length,1)
})
test('private HTTP endpoints enforce identity, origin, body size and checkout key',async t=>{
  const env={DB:local(t)},url='https://test.example'
  const headers={'oai-authenticated-user-id':'user','oai-authenticated-user-email':'user@example.com','content-type':'application/json',origin:url}
  const post=(path,body,override={})=>handle(new Request(url+path,{headers:{...headers,...override},method:'POST',body:JSON.stringify(body)}),env,{waitUntil:()=>{}},{clips:demoHashes})
  assert.equal((await post('/ops',{action:'list'},{'oai-authenticated-user-id':''})).status,401)
  assert.equal((await post('/ops',{action:'list'},{origin:'https://other.example'})).status,403)
  assert.equal((await post('/ops',{action:'list'},{'sec-fetch-site':'cross-site'})).status,403)
  assert.equal((await post('/ops',{action:'list',info:'a'.repeat(8200)})).status,413)
  assert.equal((await post('/flow/waffo',{})).status,404)
  const req=example('review',id())
  const o=await (await post('/flow/orders',req)).json()
  assert.equal((await post('/flow/'+o.id+'/simulate',{key:'fake'})).status,403)
  const review=await (await post('/flow/'+o.id+'/simulate',{key:req.key})).json()
  assert.equal(review.state,'review')
  const list=await (await post('/ops',{action:'list'})).json()
  assert.equal(list.rows.length,1)
  assert(!JSON.stringify(list).includes(req.items[0].note))
  assert.equal((await post('/ops',{action:'detail',id:o.id},{'oai-authenticated-user-id':'second'})).status,404)
})
