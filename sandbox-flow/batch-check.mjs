import {ledger} from './ledger.mjs'
import {simulator} from './simulator.mjs'
import {stockFor,printer} from './assets.mjs'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'

// Exercise five real PDF jobs and sample file checks without creating any persistent orders.
const output=await printer()
const gateway=simulator()
const book=ledger({...gateway.config,render:output.render,stock:stockFor()})
try{
  const orders=Array.from({length:5},(_,i)=>book.reserve({
    key:randomUUID(),email:'parent'+i+'@example.com',plan:i%2?'family':'single',
    items:[{name:'Mia',moment:['help','tidy','brave','effort','turns'][i]},
      ...(i%2?[{name:'Avery',moment:i===1?'brave':'help'}]:[])]
  }))
  const start=Date.now()
  await Promise.all(orders.map(async o=>{
    await gateway.checkout(o,'http://127.0.0.1:4181')
    const event=gateway.signed(gateway.event(o))
    book.webhook(...event)
    book.webhook(...event)
    await book.processOne(o.id)
  }))
  const links=new Set()
  for(const o of orders){
    const status=book.status(o.id)
    assert.equal(status.state,'ready')
    assert.equal(status.delivery.gifts.length,o.items.length)
    for(const [i,g] of status.delivery.gifts.entries()){
      const {item,pdf}=book.download(g.path.split('/')[2])
      assert.deepEqual(item,o.items[i])
      assert(pdf.length>20000)
      links.add(g.path)
    }
  }
  assert.equal(links.size,7)
  console.log('5 simulated checkouts, 10 signed notifications, 7 unique links and real PDFs, elapsed ms',Date.now()-start)
}finally{book.close();await output.close()}
