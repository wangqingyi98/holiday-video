import {DurableObject} from 'cloudflare:workers'

const names=['Mia','Avery','Oliver','Emma','Noah','Olivia','Liam']
const scenes=['help','tidy','brave','effort','eve','turns']
const hex=/^[0-9a-f]{64}$/
const CHUNK=512*1024
const DAY=86400000
const privateHeaders={
  'Cache-Control':'no-store, private, max-age=0',
  'Referrer-Policy':'no-referrer',
  'Pragma':'no-cache',
  'X-Robots-Tag':'noindex, nofollow, noarchive, nosnippet',
  'X-Content-Type-Options':'nosniff',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
  'X-Frame-Options':'DENY',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; media-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'"
}
function reply(status,body=null,extra={}){
  return new Response(body,{status,headers:{...privateHeaders,...extra}})
}
const json=(obj,status=200)=>reply(status,JSON.stringify(obj),{'Content-Type':'application/json; charset=utf-8'})
async function digest(bytes){
  const data=typeof bytes==='string'?new TextEncoder().encode(bytes):bytes
  const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',data))
  return Array.from(hash,b=>b.toString(16).padStart(2,'0')).join('')
}
function byteRange(text,length){
  if(!text)return [0,length-1]
  const match=/^bytes=(\d*)-(\d*)$/.exec(text)
  if(!match||(!match[1]&&!match[2]))return null
  const start=match[1]?Number(match[1]):Math.max(0,length-Number(match[2]))
  const end=match[1]&&match[2]?Math.min(length-1,Number(match[2])):length-1
  return start<length&&start<=end?[start,end]:null
}
// A localized stock order carries only the captions for the purchased gift.
function localized(g,lang){
  if(g.lang!==lang)return false
  if(lang===undefined)return g.cues===undefined
  if(!['es','de','ja'].includes(lang)||!Array.isArray(g.cues))return false
  if(g.scene==='custom')return g.cues.length===0
  if(!g.cues.length||g.cues.length>40)return false
  let end=0
  for(const row of g.cues){
    if(!Array.isArray(row)||row.length!==3)return false
    const [a,b,text]=row
    if(!Number.isInteger(a)||!Number.isInteger(b)||a<end||a>=b||b>35000||
       typeof text!=='string'||!text.trim()||text.length>220||/[<>\0\r]/.test(text))return false
    end=b
  }
  return true
}
function validCustomName(g){
  return typeof g.name==='string'&&(
    /^[A-Za-zÀ-ÖØ-öø-ÿ][A-Za-zÀ-ÖØ-öø-ÿ' -]{0,23}$/.test(g.name)||
    (g.lang==='ja'&&/^[ぁ-ゖァ-ヺ一-鿿][ぁ-ゖァ-ヺ一-鿿々ー・]{0,23}$/u.test(g.name)))
}
function validate(data){
  const until=Date.parse(data?.expiresAt)
  if(!Number.isFinite(until)||until<=Date.now()||until>Date.now()+31*DAY)return false
  const a=data.items
  if(!Array.isArray(a)||a.length<1||a.length>2)return false
  if(a.length===2&&(a[0]?.name===a[1]?.name||a[0]?.hash===a[1]?.hash))return false
  return a.every(g=>g&&localized(g,a[0].lang)&&[g.video,g.card,g.hash].every(x=>typeof x==='string'&&hex.test(x))&&
    (g.scene==='custom'?a.length===1&&validCustomName(g):
      names.includes(g.name)&&scenes.includes(g.scene)))
}

// One object per order. Both children are published or revoked in the same transaction.
export class GiftOrder extends DurableObject {
  constructor(ctx,env){
    super(ctx,env)
    this.sql=ctx.storage.sql
  }
  initialize(){
    this.sql.exec('CREATE TABLE IF NOT EXISTS pieces (slot INTEGER,kind TEXT,n INTEGER,chunk BLOB,PRIMARY KEY(slot,kind,n))')
    this.sql.exec('CREATE TABLE IF NOT EXISTS files (slot INTEGER,kind TEXT,sha TEXT,size INTEGER,PRIMARY KEY(slot,kind))')
    this.sql.exec('CREATE TABLE IF NOT EXISTS release (id INTEGER PRIMARY KEY, state TEXT,manifest TEXT)')
  }
  first(query,...bindings){return this.sql.exec(query,...bindings).toArray()[0]}
  async alarm(){await this.ctx.storage.deleteAll()}
  async fetch(req){
    const url=new URL(req.url)
    const path=url.pathname
    if(path.startsWith('/manage/')){
      this.initialize()
      const action=path.split('/').slice(3).join('/')
      if(req.method==='DELETE'&&action==='revoke'){
        this.ctx.storage.transactionSync(()=>{
          this.sql.exec('DELETE FROM pieces')
          this.sql.exec('DELETE FROM files')
          this.sql.exec("INSERT OR REPLACE INTO release VALUES (1,'revoked',NULL)")
        })
        await this.ctx.storage.setAlarm(Date.now()+31*DAY)
        return reply(204)
      }
      const match=/^file\/([01])\/(video|card)$/.exec(action)
      if(match&&req.method==='PUT'){
        const slot=Number(match[1]),kind=match[2]
        const limit=kind==='video'?25*1024*1024:5*1024*1024
        const size=Number(req.headers.get('Content-Length'))
        if(!size||size>limit||size<16)return reply(413)
        const data=await req.arrayBuffer()
        if(data.byteLength!==size)return reply(400)
        const sig=new TextDecoder().decode(new Uint8Array(data,0,12))
        if(kind==='video'?sig.slice(4,8)!=='ftyp':!sig.startsWith('%PDF-'))return reply(415)
        const sha=await digest(data)
        if(req.headers.get('X-File-SHA256')!==sha)return reply(422)
        return this.ctx.blockConcurrencyWhile(async()=>{
          const record=this.first('SELECT state FROM release')
          if(record?.state==='revoked')return reply(410)
          const same=this.first('SELECT sha FROM files WHERE slot=? AND kind=?',slot,kind)?.sha===sha
          if(same)return reply(204)
          if(record)return reply(409)
          await this.ctx.storage.setAlarm(Date.now()+DAY)
          this.ctx.storage.transactionSync(()=>{
            this.sql.exec('DELETE FROM pieces WHERE slot=? AND kind=?',slot,kind)
            for(let i=0;i<size;i+=CHUNK)
              this.sql.exec('INSERT INTO pieces VALUES (?,?,?,?)',slot,kind,i/CHUNK,data.slice(i,i+CHUNK))
            this.sql.exec('INSERT OR REPLACE INTO files VALUES (?,?,?,?)',slot,kind,sha,size)
          })
          return reply(204)
        })
      }
      if(action==='publish'&&req.method==='POST'){
        const size=Number(req.headers.get('Content-Length'))
        if(!size||size>4096)return reply(413)
        let d
        try{d=await req.json()}catch{return reply(400)}
        if(!validate(d))return reply(422)
        const manifest=JSON.stringify({expiresAt:d.expiresAt,items:d.items.map(({name,scene,hash,video,card,lang,cues})=>({name,scene,hash,video,card,lang,cues}))})
        return this.ctx.blockConcurrencyWhile(async()=>{
          const record=this.first('SELECT * FROM release')
          if(record)return reply(record.manifest===manifest?204:409)
          if(this.first('SELECT COUNT(*) AS n FROM files').n!==d.items.length*2)return reply(409)
          for(const [i,item] of d.items.entries())for(const kind of ['video','card'])
            if(item[kind]!==this.first('SELECT sha FROM files WHERE slot=? AND kind=?',i,kind)?.sha)return reply(409)
          await this.ctx.storage.setAlarm(Date.parse(d.expiresAt))
          this.sql.exec("INSERT INTO release VALUES (1,'live',?)",manifest)
          return reply(204)
        })
      }
      return reply(404)
    }
    const [, , token,action]=path.split('/')
    const hash=await digest(token)
    // An expired object can still be warm after deleteAll(). Never recreate tables on a public GET.
    if(!this.first("SELECT name FROM sqlite_master WHERE type='table' AND name='release'"))return reply(404)
    const record=this.first("SELECT manifest FROM release WHERE state='live'")
    if(!record)return reply(404)
    const {items,expiresAt}=JSON.parse(record.manifest)
    const slot=items.findIndex(g=>g.hash===hash)
    if(slot===-1||Date.parse(expiresAt)<=Date.now())return reply(404)
    const {name,scene,lang,cues}=items[slot]
    if(action==='details')return json({name,scene,expiresAt,lang,cues})
    const kind=action==='card.pdf'?'card':'video'
    const file=this.first('SELECT size FROM files WHERE slot=? AND kind=?',slot,kind)
    if(!file)return reply(404)
    const range=req.headers.get('Range')
    const part=byteRange(range,file.size)
    if(!part)return reply(416,null,{'Content-Range':'bytes */'+file.size})
    const [start,end]=part
    const ext=kind==='video'?'mp4':'pdf'
    const safe=name.replace(/[^A-Za-z0-9-]/g,'_')
    const disposition=action==='video.mp4'?'inline':'attachment'
    const headers={'Content-Type':kind==='video'?'video/mp4':'application/pdf',
      'Content-Disposition':disposition+'; filename="Wonderpost-'+safe+'.'+ext+'"',
      'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}
    if(range)headers['Content-Range']='bytes '+start+'-'+end+'/'+file.size
    if(req.method==='HEAD')return reply(range?206:200,null,headers)
    const from=Math.floor(start/CHUNK)
    const chunks=this.sql.exec('SELECT chunk FROM pieces WHERE slot=? AND kind=? AND n BETWEEN ? AND ? ORDER BY n',
      slot,kind,from,Math.floor(end/CHUNK)).toArray()
    const body=new Blob(chunks.map(r=>r.chunk)).slice(start-from*CHUNK,end-from*CHUNK+1)
    if(body.size!==end-start+1)return reply(503)
    return reply(range?206:200,body,headers)
  }
}

async function asset(env,url,path){
  const r=await env.ASSETS.fetch(new URL(path,url))
  if(!r.ok)return reply(404)
  return reply(200,r.body,{'Content-Type':r.headers.get('Content-Type')||'application/octet-stream'})
}
export default {
  async fetch(req,env){
    try{
      const url=new URL(req.url),path=url.pathname
      const store=id=>env.ORDERS.get(env.ORDERS.idFromName(id))
      if(path.startsWith('/manage/')){
        const id=path.split('/')[2]
        const key=req.headers.get('Authorization')||''
        if(!/^[A-Za-z0-9_-]{16}$/.test(id)||!/^Bearer [A-Za-z0-9_-]{43}$/.test(key)||
            !hex.test(env.ADMIN_HASH)||await digest(key.slice(7))!==env.ADMIN_HASH)return reply(404)
        const clean=new Request(req)
        clean.headers.delete('Authorization')
        return store(id).fetch(clean)
      }
      if(!['GET','HEAD'].includes(req.method))return reply(404)
      if(/^\/(app\.js|style\.css|santa\.webp|letter\.js)$/.test(path))return asset(env,url,path)
      // A copied link can lose the final slash. Keep every relative request in this gift.
      if(/^\/g\/[A-Za-z0-9_-]{43}$/.test(path))return reply(307,null,{Location:path+'/'})
      const route=/^\/g\/([A-Za-z0-9_-]{43})\/(details|video\.mp4|download\.mp4|card\.pdf)?$/.exec(path)
      if(!route)return reply(404)
      if(!route[2])return asset(env,url,'/')
      return store(route[1].slice(0,16)).fetch(req)
    }catch{return reply(503)}
  }
}
