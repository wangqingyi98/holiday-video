import {test} from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {ledger,digest,priceOrder} from './ledger.mjs'
import {simulator} from './simulator.mjs'

const sim=simulator()
function order(plan='single',note=''){
  const items=[{name:'Mia',moment:'help',note}]
  if(plan==='family')items.push({name:'Avery',moment:'brave'})
  return {plan,key:randomUUID(),email:'trial@example.com',items}
}
function stock(k){
  const video=Buffer.from(k.name+'-'+k.moment)
  return {video,hash:digest(video)}
}
const render=async svg=>Buffer.from('%PDF-'+svg)
function setup(t,extra={}){
  const book=ledger({...sim.config,stock,render,...extra})
  t.after(()=>book.close())
  const notify=(o,refund=false)=>book.webhook(...sim.signed(sim.event(o,refund)))
  return {book,notify}
}
const key=g=>g.path.split('/')[2]
test('server prices, immutable retries, custom quote, locked SDK request',async t=>{
  const {book}=setup(t)
  const input=order('family')
  const o=book.reserve(input)
  assert.equal(o.cents,799)
  assert.equal(book.reserve(input).id,o.id)
  assert.throws(()=>book.reserve({...input,email:'new@example.com'}))
  for(const extra of [{price:1},{items:[]},{items:input.items.slice(1)},{email:'real@company.org'},
    {items:[input.items[0],input.items[0]]},{plan:'invalid'}])assert.throws(()=>priceOrder({...input,...extra}))
  const custom=order('custom')
  custom.items[0].name='Sophia'
  custom.items[0].script='You did it!'
  const quote=book.reserve(custom)
  assert.equal(quote.state,'quote')
  await assert.rejects(sim.checkout(quote,'https://example.org'))
  await sim.checkout(o,'https://example.org')
  const request=sim.sessions.get(o.id)
  assert.equal(request.productId,sim.config.products.family.id)
  assert(!JSON.stringify(request).includes('Avery'))
  assert(!book.status(o.id).delivery)
})
test('forged, live, wrong amount, wrong recipient and wrong product are rejected',t=>{
  const {book}=setup(t)
  const o=book.reserve(order('family'))
  const event=sim.event(o),[raw,sig]=sim.signed(event)
  assert.throws(()=>book.webhook(raw+' ',sig))
  for(const patch of [{mode:'prod'},{storeId:'wrong'},{eventType:'order.pending'}])
    assert.throws(()=>book.webhook(...sim.signed({...event,...patch})))
  for(const patch of [{amount:'4.99'},{currency:'EUR'},{productId:'other'},{buyerEmail:'x@example.com'},
    {orderMetadata:{}},{paymentStatus:'pending'},{chargedAmount:'0.01'}])
    assert.throws(()=>book.webhook(...sim.signed({...event,data:{...event.data,...patch}})))
  assert.equal(book.status(o.id).state,'pending')
})
test('five simultaneous orders, repeated events and worker races give five separate inboxes',async t=>{
  const {book,notify}=setup(t)
  const batch=Array.from({length:5},(_,i)=>book.reserve({...order(i%2?'family':'single'),email:'t'+i+'@example.com'}))
  for(const o of batch){notify(o);notify(o)}
  await Promise.all([book.drain(),book.drain(),...batch.map(o=>book.processOne(o.id))])
  const codes=new Set()
  for(const o of batch){
    const {gifts}=book.status(o.id).delivery
    assert.equal(gifts.length,o.items.length)
    for(const [i,g] of gifts.entries()){
      codes.add(key(g))
      assert.equal(book.download(key(g)).item.name,o.items[i].name)
    }
    notify(o)
    assert.deepEqual(book.status(o.id).delivery.gifts,gifts)
    assert.equal(book.get(o.id).attempts,1)
  }
  assert.equal(codes.size,7)
})
test('a note holds both items; wrong stock holds all; explicit retry and refund revoke both',async t=>{
  let bad=true
  const {book,notify}=setup(t,{stock:k=>bad&&k.name==='Avery'?{...stock(k),hash:'wrong'}:stock(k)})
  const o=book.reserve(order('family','Mia helped with dinner.'))
  assert.throws(()=>book.approve(o.id))
  notify(o);await book.drain()
  assert.equal(book.status(o.id).state,'review')
  book.approve(o.id)
  await book.drain()
  assert.equal(book.status(o.id).state,'blocked')
  assert(!book.status(o.id).delivery)
  bad=false;book.retry(o.id);await book.drain()
  const codes=book.status(o.id).delivery.gifts.map(key)
  assert.match(book.download(codes[0]).pdf.toString(),/Mia helped/)
  assert.doesNotMatch(book.download(codes[1]).pdf.toString(),/Mia helped/)
  notify(o,true);notify(o)
  assert.equal(book.status(o.id).state,'refunded')
  for(const code of codes)assert(!book.download(code))
})
test('refund beats late payment and refund during rendering cannot release',async t=>{
  let stop
  const {book,notify}=setup(t,{render:()=>new Promise(resolve=>{stop=resolve})})
  const o=book.reserve(order())
  notify(o,true);notify(o)
  assert.equal(book.status(o.id).state,'refunded')
  const b=book.reserve(order())
  notify(b)
  const work=book.processOne(b.id)
  notify(b,true)
  stop(Buffer.from('%PDF-'))
  await work
  assert.equal(book.status(b.id).state,'refunded')
  assert(!book.status(b.id).delivery)
})
test('renderer retries with delay and seven-day expiry is enforced on read',async t=>{
  let now=Date.now(),n=0
  const {book,notify}=setup(t,{clock:()=>now,render:async svg=>{if(++n===1)throw Error('busy');return render(svg)}})
  const o=book.reserve(order())
  notify(o);await book.drain();await book.drain()
  assert.equal(n,1)
  now+=5001
  await book.drain()
  const {gifts,expires}=book.status(o.id).delivery
  assert(book.download(key(gifts[0])))
  now=expires
  assert.equal(book.status(o.id).state,'expired')
  assert(!book.download(key(gifts[0])))
})

test('restart reclaims a stale lease, never reissues ready links and detects changed stock',async t=>{
  const {mkdtempSync,rmSync}=await import('node:fs')
  const {tmpdir}=await import('node:os')
  const {join}=await import('node:path')
  const {DatabaseSync}=await import('node:sqlite')
  const dir=mkdtempSync(join(tmpdir(),'wp-restart-'))
  t.after(()=>rmSync(dir,{recursive:true,force:true}))
  const file=join(dir,'orders.sqlite')
  let now=Date.now(),changed=false
  const open=()=>ledger({...sim.config,file,stock:k=>changed?null:stock(k),render,clock:()=>now})
  let book=open()
  const o=book.reserve(order())
  book.webhook(...sim.signed(sim.event(o)))
  book.close()
  const db=new DatabaseSync(file)
  db.prepare("UPDATE orders SET state='working',lease='crash',next=? WHERE id=?").run(now+5000,o.id)
  db.close()
  book=open()
  await book.drain()
  assert.equal(book.status(o.id).state,'working')
  now+=5001
  await book.drain()
  const ticket=key(book.status(o.id).delivery.gifts[0])
  book.close()
  book=open()
  await book.drain()
  assert.equal(key(book.status(o.id).delivery.gifts[0]),ticket)
  assert(book.download(ticket))
  changed=true
  assert(!book.download(ticket))
  book.close()
})

test('three failed renders stop automatic retries, then operator can retry once',async t=>{
  let now=Date.now(),fail=true
  const {book,notify}=setup(t,{clock:()=>now,render:async svg=>fail?Buffer.from('broken'):render(svg)})
  const o=book.reserve(order())
  notify(o)
  for(let i=0;i<5;i++){await book.drain();now+=50000}
  assert.equal(book.get(o.id).attempts,3)
  assert.equal(book.status(o.id).state,'blocked')
  assert(!book.status(o.id).delivery)
  fail=false
  book.retry(o.id)
  await book.drain()
  assert.equal(book.status(o.id).state,'ready')
  assert.throws(()=>book.retry(o.id))
})
