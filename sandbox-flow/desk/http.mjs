import {DeskError,service,hash} from './service.mjs'
import {documentFor} from './pdf.mjs'
import {compose} from '../../sandbox-call/personalize.mjs'
import {letter} from '../../sandbox-call/letter.mjs'

const baseHeaders={
  'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow, noarchive',
  'Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
  'Content-Security-Policy':"default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; frame-ancestors 'self'; base-uri 'none'; form-action 'none'"
}
const send=(status,data='',type='text/plain; charset=utf-8',headers={})=>
  new Response(data,{status,headers:{...baseHeaders,'Content-Type':type,...headers}})
const json=body=>send(200,JSON.stringify(body),'application/json; charset=utf-8')
function giftPage(template,item,path){
  return template.replaceAll('GUESTNAME',item.name).replaceAll('GIFT_PATH',path)
    .replace('LETTER_ART',()=>letter(compose(item)))
}
const encoder=new TextEncoder()
async function limited(req){
  const stream=req.body?.getReader()
  if(!stream)throw new DeskError(400)
  let size=0,raw=''
  const decode=new TextDecoder('utf-8',{fatal:true})
  for(;;){
    const {done,value}=await stream.read()
    if(done)break
    size+=value.byteLength
    if(size>8192){await stream.cancel();throw new DeskError(413)}
    raw+=decode.decode(value,{stream:true})
  }
  const obj=JSON.parse(raw+decode.decode())
  if(!obj||typeof obj!=='object'||Array.isArray(obj))throw new DeskError(400)
  return obj
}
// Called only after the owner-private Sites gateway. No email address from the
// session enters a receipt. OAuth headers never come from the order payload.
export async function handle(req,env,ctx,compiled){
  const {origin,pathname}=new URL(req.url)
  const uid=req.headers.get('oai-authenticated-user-id')
  if(!uid||!req.headers.get('oai-authenticated-user-email'))return send(401)
  if(!env.DB)return send(503)
  const owner=await hash(encoder.encode('wp-desk-v1/'+uid))
  const book=service({db:env.DB,owner,pdf:data=>documentFor(data,compiled.art),
    stock:({name})=>Object.hasOwn(compiled.clips,name)?{
      sample:true,bundled:true,hash:compiled.clips[name],url:'/shop/'+name.toLowerCase()+'.mp4'
    }:null})
  // Keep the job alive even if the operator closes their tab during delivery.
  const keep=promise=>{
    ctx.waitUntil(promise.then(()=>{},()=>{}))
    return promise
  }
  try{
    const link=pathname.match(/^\/gift\/([a-f0-9-]{36})\/([a-f0-9]{64})(?:\/(video.mp4|letter.pdf)?)?$/)
    if(link){
      if(req.method!=='GET'&&req.method!=='HEAD')return send(405)
      const g=await book.gift(link[1],link[2])
      if(link[3]==='video.mp4')return send(302,'','video/mp4',{Location:g.url})
      if(link[3]==='letter.pdf')return send(200,g.pdf,'application/pdf',{'Content-Disposition':'attachment; filename="Santa-letter.pdf"'})
      return send(200,giftPage(compiled.template,g.item,'/gift/'+link[1]+'/'+link[2]+'/'),'text/html; charset=utf-8')
    }
    if(req.method!=='POST')return send(405)
    if(req.headers.get('origin')!==origin||req.headers.get('content-type')!=='application/json'||
      (req.headers.has('sec-fetch-site')&&req.headers.get('sec-fetch-site')!=='same-origin'))return send(403)
    const body=await limited(req)
    if(pathname==='/ops'){
      const {action,id,version,amount,kind,key}=body
      if(action==='list'){
        await keep(book.drain())
        return json({rows:await book.list()})
      }
      if(action==='detail')return json(await book.detail(id))
      if(action==='example'){
        const sample=await keep(book.sample(kind,key))
        return json(await book.detail(sample.id))
      }
      const o=await book.decide(id,action,version,amount)
      if(o.state==='queued')await keep(book.finish(o.id))
      return json(await book.detail(o.id))
    }
    if(pathname==='/flow/orders'){
      await book.cleanup()
      const o=await book.reserve(body)
      return json(await book.status(o.id))
    }
    const route=pathname.match(/^\/flow\/([a-f0-9-]{36})\/(status|simulate|refund)$/)
    if(!route)return send(404)
    const o=await book.get(route[1])
    if(o.key!==body.key)return send(403)
    if(route[2]==='refund')await keep(book.refund(o.id,o.key))
    else await keep((async()=>{
      if(route[2]==='simulate')await book.pay(o.id,o.key)
      await book.finish(o.id)
    })())
    return json(await book.status(o.id))
  }catch(error){
    if(error instanceof DeskError)return send(error.status)
    if(error instanceof SyntaxError||error instanceof TypeError)return send(400)
    return send(503)
  }
}
