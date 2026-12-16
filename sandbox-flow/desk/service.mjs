// Isolated, authenticated shop rehearsal. No provider keys, external email,
// general-purpose webhooks, or public checkout routes are accepted here.
import {decision,day,describe,example,needsReview,priceOrder,publicSummary} from './policy.mjs'
import {compose} from '../../sandbox-call/personalize.mjs'
import {Buffer} from 'node:buffer'

export class DeskError extends Error {
  constructor(status=409){super('Order unavailable');this.status=status}
}
const ensure=(ok,code)=>{if(!ok)throw new DeskError(code)}
const uuid=()=>crypto.randomUUID()
export const hash=async data=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),n=>n.toString(16).padStart(2,'0')).join('')
const secret=()=>uuid().replaceAll('-','')+uuid().replaceAll('-','')
const unpack=row=>row?{...JSON.parse(row.record),id:row.id,created:row.created,
  state:row.state,due:row.due,version:row.version,purge:row.purge}:null
function pack({id,created,state,due,version,purge,...data}){
  return JSON.stringify(data)
}
function log(o,event,now){
  o.events=[...o.events.slice(-39),{event,at:now}]
}
const result=o=>({id:o.id,state:o.state,plan:o.plan,cents:o.cents,offer:o.offer,
  fault:o.fault,delivery:o.state==='ready'?o.delivery:null})

// The two already-public samples are verified at packaging. Never authorize
// an external redirect or pass private stock through a public file route.
async function matches(asset,name){
  if(!asset)return false
  if(asset.sample===true&&asset.bundled===true)
    return ['Mia','Avery'].includes(name)&&asset.url==='/shop/'+name.toLowerCase()+'.mp4'&&/^[a-f0-9]{64}$/.test(asset.hash)
  return asset.video instanceof Uint8Array&&asset.hash===await hash(asset.video)
}

// Each state transition, audit entry and test-inbox write is one CAS. A stale
// worker cannot overwrite a refund or a second operator's decision.
export function service({db,owner,stock,pdf,now=Date.now}){
  ensure(owner&&typeof owner==='string'&&owner.length<512,403)
  const sql=(query,...params)=>db.prepare(query).bind(owner,...params)
  const read='SELECT id,state,version,created,due,purge,record FROM desk_orders WHERE owner=?'
  const byId=async id=>unpack(await sql(read+' AND id=?',id).first())
  async function save(o,event,documents=null){
    log(o,event,now())
    const w=await db.prepare(`UPDATE desk_orders SET state=?, due=?, purge=?, version=version+1, record=?, documents=?
      WHERE owner=? AND id=? AND version=?`).bind(o.state,o.due,o.purge,pack(o),documents,owner,o.id,o.version).run()
    if(w.meta.changes!==1)return false
    o.version++
    return true
  }
  async function get(id){
    ensure(typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id),404)
    const o=await byId(id)
    ensure(o&&o.purge>now(),404)
    if(o.state==='ready'&&o.delivery.expires<=now()){
      o.state='expired'
      delete o.delivery
      if(!await save(o,'expired'))return get(id)
    }
    return o
  }
  async function reserve(input){
    let data
    try{data=priceOrder(input)}catch{throw new DeskError(422)}
    const time=now()
    const o={id:uuid(),created:time,state:data.plan==='custom'?'quote':'pending',version:1,
      purge:time+14*day,due:0,...data,attempts:0,approved:false,paid:false,events:[]}
    log(o,o.state,time)
    const w=await sql(`INSERT INTO desk_orders(owner,id,request,state,version,created,due,purge,record)
      VALUES(?,?,?,?,?,?,?,?,?) ON CONFLICT(owner,request) DO NOTHING`,
      o.id,o.key,o.state,1,time,0,o.purge,pack(o)).run()
    if(w.meta.changes===1)return o
    const old=unpack(await sql(read+' AND request=?',data.key).first())
    ensure(old&&old.purge>time&&old.email===data.email&&old.plan===data.plan&&JSON.stringify(old.items)===JSON.stringify(data.items))
    return get(old.id)
  }
  async function pay(id,key){
    const o=await get(id)
    ensure(o.key===key,403)
    ensure(o.plan!=='custom')
    if(o.state!=='pending')return o
    o.paid=true
    // A direct form submission must not bypass name confirmation. A name
    // with no sample still reaches the inventory check and is blocked there.
    o.state=needsReview(o.items)||o.items.some(i=>['Mia','Avery'].includes(i.name)&&i.confirmed!==true)?'review':'queued'
    await save(o,'test_paid')
    return get(id)
  }
  async function refund(id,key,version){
    for(let i=0;i<5;i++){
      const o=await get(id)
      ensure(key?key===o.key:version===o.version,key?403:409)
      ensure(o.paid&&o.plan!=='custom')
      if(o.state==='refunded')return o
      o.state='refunded'
      o.due=0
      delete o.delivery
      o.fault=null
      if(await save(o,'refunded'))return o
    }
    throw new DeskError()
  }
  async function decide(id,action,version,amount){
    if(action==='refund')return refund(id,null,version)
    const o=await get(id)
    ensure(o.version===version)
    try{Object.assign(o,decision(o,action,amount))}catch{throw new DeskError()}
    ensure(await save(o,action==='quote'?'quoted':action))
    return o
  }
  async function build(id){
    const o=await get(id)
    if(!['queued','working','retry'].includes(o.state)||o.due>now())return o
    ensure(o.paid&&o.plan!=='custom'&&(!needsReview(o.items)||o.approved))
    if(o.attempts>=3){
      o.state='blocked'
      o.fault='render'
      await save(o,'blocked')
      return get(id)
    }
    o.state='working'
    o.due=now()+60000
    o.attempts++
    if(!await save(o,'working'))return get(id)
    let fault='inventory'
    const gifts=[],documents=[]
    try{
      for(const item of o.items){
        fault='inventory'
        const asset=await stock(item)
        if(!await matches(asset,item.name))throw Error('Unmatched inventory')
        fault='render'
        const bytes=await pdf(compose(item))
        if(bytes.length>480000||new TextDecoder().decode(bytes.subarray(0,5))!=='%PDF-')throw Error('Invalid document')
        documents.push(Buffer.from(bytes).toString('base64'))
        gifts.push({name:item.name,path:'/gift/'+id+'/'+secret()+'/',sample:asset.sample===true,
          videoHash:asset.hash,pdfHash:await hash(bytes)})
      }
    }catch{
      o.state=fault==='inventory'||o.attempts>=3?'blocked':'retry'
      o.due=o.state==='retry'?now()+1000*o.attempts:0
      o.fault=fault
      await save(o,o.state)
      return get(id)
    }
    const received=now()
    o.state='ready'
    o.due=0
    o.fault=null
    o.purge=Math.max(o.purge,received+8*day)
    o.delivery={gifts,received,expires:received+7*day}
    await save(o,'ready',JSON.stringify(documents))
    return get(id)
  }
  // Short retries stay in this event's lifetime. Durable state also permits a
  // later request to recover an interrupted rendering job.
  async function finish(id,sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))){
    let o=await build(id)
    for(let n=0;n<2&&o.state==='retry';n++){
      await sleep(Math.max(0,o.due-now())+20)
      o=await build(id)
    }
    return o
  }
  async function drain(){
    const rows=await sql(`SELECT id FROM desk_orders WHERE owner=? AND state IN ('queued','retry','working')
        AND due<=? AND purge>? ORDER BY created LIMIT 5`,now(),now()).all()
    for(const {id} of rows.results)await finish(id)
  }
  async function cleanup(){
    await sql(`DELETE FROM desk_orders WHERE owner=? AND purge<=?`,now()).run()
  }
  async function list(){
    await cleanup()
    const rows=await sql(read+' ORDER BY created DESC,id LIMIT 500').all()
    return rows.results.map(row=>{
      const o=unpack(row)
      if(o.state==='ready'&&o.delivery.expires<=now())o.state='expired'
      return publicSummary(o)
    })
  }
  async function gift(id,code){
    const o=await get(id)
    ensure(o.state==='ready'&&code&&/^[a-f0-9]{64}$/.test(code),404)
    const pos=o.delivery.gifts.findIndex(g=>g.path==='/gift/'+id+'/'+code+'/')
    ensure(pos>=0,404)
    const item=o.items[pos], expected=o.delivery.gifts[pos]
    const asset=await stock(item)
    ensure(await matches(asset,item.name)&&asset.hash===expected.videoHash,404)
    const row=await sql("SELECT documents FROM desk_orders WHERE owner=? AND id=? AND version=? AND state='ready'",id,o.version).first()
    ensure(row,404)
    // Orders created with the first sandbox schema can still use their
    // deterministic document if the saved digest agrees.
    const doc=row.documents?Buffer.from(JSON.parse(row.documents)[pos],'base64'):await pdf(compose(item))
    ensure(await hash(doc)===expected.pdfHash,404)
    ensure((await get(id)).state==='ready',404)
    return {item,pdf:doc,video:asset.video,url:asset.bundled===true?asset.url:null,sample:asset.sample===true}
  }
  async function sample(kind,key){
    const o=await reserve(example(kind,key))
    if(o.state==='pending')await pay(o.id,key)
    return finish(o.id)
  }
  return {get,byId,reserve,pay,refund,decide,build,finish,drain,cleanup,list,gift,sample,
    detail:async id=>describe(await get(id)),status:async id=>result(await get(id))}
}
