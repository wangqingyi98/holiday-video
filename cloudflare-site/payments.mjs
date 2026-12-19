import {tagCheckout} from './attribution.mjs'
import {WaffoPancake,verifyWebhook} from '@waffo/pancake-ts'
const origin='https://trywonderpost.com'
const store='STO_3H86uxwPqupHbX0tOJ8WBO'
const merchant='MER_5Bmbp6maQjGHdQEevfR0Ql'
export const products={
  single:{id:'PROD_3ZSy2lji1D86JHv5oLTPUg',price:499,title:'Wonderpost Personalized Santa video gift'},
  family:{id:'PROD_6h2i8Eq8ocdc7GQV11k37K',price:799,title:'Wonderpost Family Santa Video Gift Set'}
}
const reply=(status,data={})=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}})
const ident=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x)
const money=x=>typeof x==='string'&&/^\d{1,6}(?:\.\d{1,2})?$/.test(x)?Math.round(Number(x)*100):NaN
async function digest(s){
 const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))
 return Array.from(new Uint8Array(h),x=>x.toString(16).padStart(2,'0')).join('')
}
// A localized stock code is the original SKU plus the audio language.
// Persist that complete choice in the existing signed order. Never accept free text.
export function languageOf(code){
 return code.length===5?'en':code.slice(6).toLowerCase()
}
export function selection(codes){
 if(!Array.isArray(codes)||![1,2].includes(codes.length)||!codes.every(c=>typeof c==='string'&&/^WB-[1-7][1-6](?:-(?:ES|DE|JA))?$/.test(c)))return
 if(codes.length===2&&(codes[0][3]===codes[1][3]||languageOf(codes[0])!==languageOf(codes[1])))return
 return codes.length===2?'family':'single'
}
async function setup(db){
 await db.prepare(`CREATE TABLE IF NOT EXISTS wp_sales(
 ref TEXT PRIMARY KEY, plan TEXT NOT NULL, codes TEXT NOT NULL, created INTEGER NOT NULL,
 bucket TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'pending',ord TEXT UNIQUE,payment TEXT UNIQUE,
 event TEXT UNIQUE,changed INTEGER)`).run()
 await db.prepare('CREATE INDEX IF NOT EXISTS wp_sales_limit ON wp_sales(bucket,created)').run()
 await db.prepare('CREATE TABLE IF NOT EXISTS wp_delivery_contact(ref TEXT PRIMARY KEY,ord TEXT NOT NULL,email TEXT NOT NULL)').run()
}
export async function sales(db){
 await setup(db)
 const {results}=await db.prepare(`SELECT s.ord,s.state,s.codes,s.plan,s.changed,
 CASE WHEN s.state='paid_review' THEN c.email END AS email
 FROM wp_sales s LEFT JOIN wp_delivery_contact c ON c.ref=s.ref AND c.ord=s.ord
 WHERE s.state IN ('paid_review','check','refunded') ORDER BY s.changed DESC,s.ord DESC LIMIT 201`).all()
 return reply(200,{orders:results.slice(0,200),more:results.length>200})
}
export async function record(db,event){
 const d=event?.data,ref=d?.orderMerchantExternalId
 if(event?.mode!=='prod'||event.storeId!==store)return reply(403)
 if(!['order.completed','refund.succeeded'].includes(event.eventType)||!/^WP-[1-7][1-6](-(?:ES|DE|JA))?(?:-[1-7][1-6]\1)?-[a-f0-9]{32}$/.test(ref))return reply(200,{ignored:true})
 if(!ident(d.orderId)||!ident(event.eventId))return reply(400)
 const row=await db.prepare('SELECT * FROM wp_sales WHERE ref=?').bind(ref).first()
 if(!row)return reply(200,{ignored:true})
 if(row.ord&&row.ord!==d.orderId)return reply(409)
 if(event.eventType==='refund.succeeded'){
   await db.prepare("UPDATE wp_sales SET state='refunded',ord=?,changed=unixepoch() WHERE ref=? AND (ord IS NULL OR ord=?)").bind(d.orderId,ref,d.orderId).run()
   return reply(200,{received:true})
 }
 if(row.state==='refunded')return reply(200,{received:true})
 if(row.state!=='pending')return reply(row.payment===d.paymentId?200:409,{received:true})
 const p=products[row.plan],m=d.orderMetadata
 const total=money(d.listPrice?.total??d.total??d.amount)
 const base=money(d.listPrice?.subtotal??d.subtotal??d.amount)
 const tax=money(d.listPrice?.taxAmount??d.taxAmount??'0')
 const ok=d.paymentStatus==='succeeded'&&d.orderStatus==='completed'&&d.currency==='USD'&&
   d.productName===p.title&&(!d.productId||d.productId===p.id)&&m?.product===p.id&&m?.selection===row.codes&&
   base===p.price&&total===base+tax&&money(d.chargedAmount??d.amount)===total&&ident(d.paymentId)
 // Link to the verified order before changing state. A retry can finish an interrupted write.
 const email=typeof d.buyerEmail==='string'?d.buyerEmail.trim():''
 if(ok&&email.length<=254&&/^[^\s@\x00-\x1f]+@[^\s@\x00-\x1f]+\.[^\s@\x00-\x1f]+$/.test(email)){
   await db.prepare("INSERT OR IGNORE INTO wp_delivery_contact(ref,ord,email) SELECT ref,?,? FROM wp_sales WHERE ref=? AND state='pending'").bind(d.orderId,email,ref).run()
 }
 await db.prepare("UPDATE wp_sales SET state=?,ord=?,payment=?,event=?,changed=unixepoch() WHERE ref=? AND state='pending'")
   .bind(ok?'paid_review':'check',d.orderId,ident(d.paymentId)?d.paymentId:null,event.eventId,ref).run()
 return reply(200,{received:true})
}
export async function pay(request,env){
 const url=new URL(request.url),db=env.FUNNEL
 if(url.origin===origin&&url.pathname==='/api/desk-sales'&&!url.search&&request.method==='GET'){
   const auth=request.headers.get('authorization')||''
   if(!/^Bearer [a-f0-9]{64}$/.test(auth)||await digest(auth.slice(7))!=='c03774c09c46b0af3b24514c9f71899e99e166534310b3e3cae610f0cff90c9f')return reply(401)
   return sales(db)
 }
 if(url.origin!==origin||url.search||request.method!=='POST')return reply(404)
 const hook=url.pathname==='/api/waffo'
 if(!hook&&(!['/api/checkout','/api/payment-status'].includes(url.pathname)||request.headers.get('origin')!==origin||request.headers.get('content-type')!=='application/json'))return reply(403)
 const limit=hook?262144:512
 if(!request.body||Number(request.headers.get('content-length'))>limit)return reply(413)
 const chunks=[];let bytes=0
 for await(const part of request.body){bytes+=part.length;if(bytes>limit)return reply(413);chunks.push(part)}
 const raw=await new Blob(chunks).text()
 if(hook){
   const sig=request.headers.get('X-Waffo-Signature')
   if(!sig||sig.length>2048)return reply(400)
   try{verifyWebhook(raw,sig,{environment:'prod'})}catch{return reply(401)}
   const data=JSON.parse(raw)
   await setup(db)
   return record(db,data)
 }
 let body
 try{body=JSON.parse(raw)}catch{return reply(400)}
 if(typeof body?.token!=='string'||!/^([a-f0-9]{64})$/.test(body.token))return reply(400)
 const plan=selection(body.codes)
 if(!plan)return reply(400)
 const codes=body.codes.join(','),p=products[plan]
 const suffix=(await digest(body.token+codes)).slice(0,32)
 const locale=languageOf(body.codes[0])
 // Keep the language readable in merchant receipts as well as signed metadata.
 const ref='WP-'+body.codes.map(c=>c.slice(3)).join('-')+'-'+suffix
 await setup(db)
 if(url.pathname==='/api/payment-status'){
   const r=await db.prepare('SELECT state FROM wp_sales WHERE ref=?').bind(ref).first()
   return r?reply(200,{state:r.state}):reply(404)
 }
 if(!env.WAFFO_CHECKOUT_KEY)return reply(503)
 const bucket=(await digest(env.WAFFO_CHECKOUT_KEY.slice(-80)+new Date().toISOString().slice(0,10)+':'+request.headers.get('cf-connecting-ip'))).slice(0,24)
 await db.prepare("DELETE FROM wp_sales WHERE state='pending' AND created<unixepoch()-604800").run()
 await db.prepare("INSERT OR IGNORE INTO wp_sales(ref,plan,codes,created,bucket) SELECT ?,?,?,unixepoch(),? WHERE (SELECT COUNT(*) FROM wp_sales WHERE bucket=? AND created>unixepoch()-600)<20").bind(ref,plan,codes,bucket,bucket).run()
 const row=await db.prepare('SELECT state,created FROM wp_sales WHERE ref=?').bind(ref).first()
 if(!row)return reply(429)
 if(row.state!=='pending'||Date.now()/1000-row.created>1800)return reply(409)
 let stage='key'
 try{
   const api=new WaffoPancake({merchantId:merchant,environment:'prod',privateKey:env.WAFFO_CHECKOUT_KEY,
     fetch:async(u,opts)=>{
       stage='network'
       let res
       try{
         res=await globalThis.fetch(u,{...opts,redirect:'manual'})
       }catch(err){
         const kind=['internal error','network connection lost','too many','ssl','invalid','not a function','not allowed','not implemented','dns','timed out','disconnected','unreachable'].find(v=>err.message.toLowerCase().includes(v))
         stage='network-'+(kind||err.name)
         throw err
       }
       stage='gateway-'+res.status
       return res
     }})
   stage='sign'
   const result=await api.checkout.anonymous.create({productId:p.id,currency:'USD',orderMerchantExternalId:ref,
      metadata:{product:p.id,selection:codes},successUrl:origin+(locale==='en'?'':'/'+locale)+'/paid/?r='+suffix,expiresInSeconds:1800},{idempotencyKey:ref})
   stage='redirect'
   const link=new URL(result.checkoutUrl)
   if(link.protocol!=='https:'||link.username||link.password||!['pancake.waffo.ai','checkout.waffo.ai'].includes(link.host)||link.searchParams.has('test'))throw Error()
   await tagCheckout(db,ref,body.visit)
   return reply(200,{url:link.href,returnId:suffix})
 }catch(e){
   // Keep provider error bodies, signatures and checkout sessions out of logs.
   const code=e.errors?.[0]?.code
   return reply(424,{reason:stage,code:typeof code==='string'&&/^[A-Z_]{2,48}$/.test(code)?code:undefined})
 }
}
