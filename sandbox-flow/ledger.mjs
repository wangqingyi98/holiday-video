import {DatabaseSync} from 'node:sqlite'
import {createHash,randomBytes,randomUUID} from 'node:crypto'
import {verifyWebhook} from '@waffo/pancake-ts'
import {compose,composeCustom} from '../sandbox-call/personalize.mjs'
import {letter} from '../sandbox-call/letter.mjs'
import inventory from '../fulfillment/v2-manifest.json' with {type:'json'}

export const digest=data=>createHash('sha256').update(data).digest('hex')
const token=()=>randomBytes(32).toString('hex')
const requireOk=(ok,message='Invalid request')=>{if(!ok)throw Error(message)}
const codes={single:499,family:799,custom:null}
const ref=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x)
const hasOnly=(obj,keys)=>obj&&Object.keys(obj).every(x=>keys.includes(x))
export function priceOrder(input){
  requireOk(hasOnly(input,['plan','items','email','key']))
  const {plan,items,key}=input
  requireOk(typeof key==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(key))
  requireOk(Object.hasOwn(codes,plan)&&typeof plan==='string'&&Array.isArray(items))
  requireOk(items.length===(plan==='family'?2:1))
  requireOk(typeof input.email==='string'&&/^[a-z0-9_+-]{1,48}@example[.]com$/i.test(input.email))
  const clean=items.map(k=>{
    requireOk(hasOnly(k,['name','moment','christmasEve','note','script']))
    const {name,moment,christmasEve=false,note='',script=''}=k
    requireOk(typeof christmasEve==='boolean'&&typeof note==='string'&&typeof script==='string'&&note.length<=80)
    const item={name,moment,christmasEve,note:note.trim(),script:script.trim()}
    if(plan==='custom'){
      requireOk(script.length<=140&&!/[@<>]|https?:|www\.|\d{3}/i.test(script))
      composeCustom(item)
    }else{
      requireOk(!script&&Object.hasOwn(inventory,name+'-'+moment))
      compose(item)
    }
    return item
  })
  requireOk(new Set(clean.map(k=>k.name)).size===items.length)
  return {key,plan,items:clean,email:input.email.toLowerCase(),cents:codes[plan]}
}

// One SQLite ledger for the isolated rehearsal. No mail transport or production credentials.
export function ledger({file=':memory:',products,store,publicKey,stock,render,clock=()=>Date.now()}){
  const db=new DatabaseSync(file)
  db.exec(`PRAGMA foreign_keys=ON; PRAGMA busy_timeout=4000;
    CREATE TABLE IF NOT EXISTS orders(
      id TEXT PRIMARY KEY, request TEXT UNIQUE NOT NULL, body TEXT NOT NULL,
      state TEXT NOT NULL, created INTEGER, ord TEXT UNIQUE, payment TEXT UNIQUE,
      event TEXT UNIQUE, approved INTEGER DEFAULT 0, attempts INTEGER DEFAULT 0,
      lease TEXT, next INTEGER DEFAULT 0, fault TEXT);
    CREATE TABLE IF NOT EXISTS reversals(id TEXT,ord TEXT,PRIMARY KEY(id,ord));
    CREATE TABLE IF NOT EXISTS assets(
      ticket TEXT PRIMARY KEY, id TEXT REFERENCES orders, pos INTEGER, videoHash TEXT, pdfHash TEXT,
      pdf BLOB, expires INTEGER, UNIQUE(id,pos));
    CREATE TABLE IF NOT EXISTS outbox(id TEXT PRIMARY KEY REFERENCES orders, recipient TEXT, message TEXT);`)
  const query=(q,...a)=>db.prepare(q).get(...a)
  const exec=(q,...a)=>db.prepare(q).run(...a)
  function atomic(fn){
    db.exec('BEGIN IMMEDIATE')
    try{const result=fn();db.exec('COMMIT');return result}
    catch(e){db.exec('ROLLBACK');throw e}
  }
  function get(id){
    const row=query('SELECT * FROM orders WHERE id=?',id)
    requireOk(row,'Unknown test order')
    return {...row,...JSON.parse(row.body)}
  }
  function reserve(input){
    const data=priceOrder(input)
    const body=JSON.stringify(data)
    return atomic(()=>{
      const old=query('SELECT * FROM orders WHERE request=?',data.key)
      if(old){requireOk(old.body===body,'Changed retry');return get(old.id)}
      const id=randomUUID()
      exec('INSERT INTO orders(id,request,body,state,created) VALUES(?,?,?,?,?)',
        id,data.key,body,data.plan==='custom'?'quote':'pending',clock())
      return get(id)
    })
  }
  function webhook(raw,signature){
    requireOk(publicKey&&typeof raw==='string'&&raw.length<=262144&&signature)
    verifyWebhook(raw,signature,{publicKey})
    const event=JSON.parse(raw), d=event.data
    requireOk(event.mode==='test'&&store&&event.storeId===store&&ref(event.eventId)&&ref(d?.orderId))
    return atomic(()=>{
      const o=get(d.orderMerchantExternalId)
      requireOk(o.plan!=='custom')
      if(event.eventType==='refund.succeeded'){
        exec('INSERT OR IGNORE INTO reversals VALUES(?,?)',o.id,d.orderId)
        if(o.ord===d.orderId){
          exec("UPDATE orders SET state='refunded',lease=NULL WHERE id=?",o.id)
          exec('DELETE FROM outbox WHERE id=?',o.id)
          exec('DELETE FROM assets WHERE id=?',o.id)
        }
        return
      }
      const amount=(o.cents/100).toFixed(2)
      const product=products[o.plan]
      requireOk(product?.id&&product.title&&event.eventType==='order.completed'&&
        d.paymentStatus==='succeeded'&&d.orderStatus==='completed'&&d.amount===amount&&
        (d.chargedAmount===undefined||d.chargedAmount===amount)&&d.currency==='USD'&&
        d.productName===product.title&&d.orderMetadata?.product===product.id&&
        (d.productId===undefined||d.productId===product.id)&&d.orderMetadata.preview_id===o.id&&
        ref(d.paymentId)&&typeof d.buyerEmail==='string'&&d.buyerEmail.trim().toLowerCase()===o.email,
        'Payment mismatch')
      if(o.ord){
        requireOk(o.ord===d.orderId&&o.payment===d.paymentId,'Conflicting payment')
        return
      }
      const reversed=query('SELECT 1 FROM reversals WHERE id=? AND ord=?',o.id,d.orderId)
      const state=reversed?'refunded':o.items.some(k=>k.note)?'review':'queued'
      exec('UPDATE orders SET ord=?,payment=?,event=?,state=? WHERE id=?',d.orderId,d.paymentId,event.eventId,state,o.id)
    })
  }
  function approve(id){
    const row=exec("UPDATE orders SET approved=1,state='queued' WHERE id=? AND state='review' AND ord IS NOT NULL",id)
    requireOk(row.changes===1,'Not awaiting review')
  }
  // A lease prevents two jobs releasing the same family. Recheck it after asynchronous PDF work.
  async function processOne(id){
    const lease=token(), now=clock()
    const claimed=exec(`UPDATE orders SET state='working',lease=?,next=?,attempts=attempts+1
      WHERE id=? AND ord IS NOT NULL AND state IN ('queued','retry','working') AND next<=?`,lease,now+120000,id,now)
    if(!claimed.changes)return
    const o=get(id)
    let fault='inventory'
    try{
      const loaded=o.items.map(item=>{
        const asset=stock(item)
        requireOk(asset&&asset.hash===digest(asset.video))
        return {item,hash:asset.hash,sample:asset.sample===true}
      })
      fault='render'
      const parts=[]
      for(const {item,hash,sample} of loaded){
        const pdf=await render(letter(compose(item)))
        requireOk(Buffer.isBuffer(pdf)&&pdf.toString('ascii',0,5)==='%PDF-')
        parts.push({item,hash,pdf,code:token(),sample})
      }
      atomic(()=>{
        const latest=get(id)
        if(latest.state!=='working'||latest.lease!==lease)return
        requireOk(!o.items.some(k=>k.note)||latest.approved===1)
        const expires=clock()+7*86400000
        const gifts=parts.map(({item,hash,pdf,code,sample},i)=>{
          exec('INSERT INTO assets VALUES(?,?,?,?,?,?,?)',digest(code),id,i,hash,digest(pdf),pdf,expires)
          return {name:item.name,sample,path:'/gift/'+code+'/'}
        })
        exec('INSERT INTO outbox VALUES(?,?,?)',id,o.email,JSON.stringify({gifts,expires}))
        exec("UPDATE orders SET state='ready',lease=NULL,fault=NULL WHERE id=?",id)
      })
    }catch{
      const state=fault==='inventory'||o.attempts>=3?'blocked':'retry'
      exec('UPDATE orders SET state=?,fault=?,next=?,lease=NULL WHERE id=? AND lease=?',
        state,fault,clock()+o.attempts*5000,id,lease)
    }
  }
  async function drain(){
    const due=db.prepare("SELECT id FROM orders WHERE state IN ('queued','retry','working') AND next<=? ORDER BY created LIMIT 10").all(clock())
    for(const {id} of due)await processOne(id)
  }
  function status(id){
    const o=get(id)
    const msg=query('SELECT * FROM outbox WHERE id=?',id)
    const delivery=o.state==='ready'&&msg?.recipient===o.email?JSON.parse(msg.message):null
    const expired=delivery&&delivery.expires<=clock()
    return {id,plan:o.plan,cents:o.cents,state:expired?'expired':o.state,fault:o.fault,
      delivery:expired?null:delivery}
  }
  function download(code){
    const asset=query("SELECT a.* FROM assets a JOIN orders o ON o.id=a.id WHERE ticket=? AND expires>? AND o.state='ready'",digest(code),clock())
    if(!asset)return null
    const item=get(asset.id).items[asset.pos]
    const media=stock(item),pdf=Buffer.from(asset.pdf)
    if(!media||digest(media.video)!==asset.videoHash||digest(pdf)!==asset.pdfHash)return null
    return {item,pdf,video:media.video,sample:media.sample===true}
  }
  function retry(id){
    requireOk(exec("UPDATE orders SET state='queued',next=0,attempts=0 WHERE id=? AND state='blocked' AND ord IS NOT NULL",id).changes===1)
  }
  return {get,reserve,webhook,approve,retry,processOne,drain,status,download,
    list:()=>db.prepare('SELECT id,state,fault,attempts FROM orders ORDER BY created DESC LIMIT 50').all(),
    close:()=>db.close()}
}
