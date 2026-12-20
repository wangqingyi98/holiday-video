import {DurableObject} from 'cloudflare:workers'
import {catalog,digest} from './gift.mjs'

const chunk=512*1024
export const stockPath=/^\/stock\/(WB-[1-7][1-6](?:-(?:ES|DE|JA))?)\/(video|card)$/
const http=(status,body=null,headers={})=>new Response(body,{status,headers:{'Cache-Control':'no-store',...headers}})

// One private object per SKU. Only the internal binding can read bytes.
// Never turn the operator's upload route into a public file server.
export class Inventory extends DurableObject{
  constructor(ctx,env){
    super(ctx,env)
    this.db=ctx.storage.sql
    this.db.exec('CREATE TABLE IF NOT EXISTS pieces(kind TEXT,n INTEGER,bytes BLOB,PRIMARY KEY(kind,n))')
    this.db.exec('CREATE TABLE IF NOT EXISTS stock(kind TEXT PRIMARY KEY,sha TEXT NOT NULL,size INTEGER NOT NULL)')
  }
  async fetch(req){
    const m=stockPath.exec(new URL(req.url).pathname)
    if(!m)return http(404)
    const [,code,kind]=m,hash=catalog[code][kind]
    const data=()=>this.db.exec('SELECT size FROM stock WHERE kind=? AND sha=?',kind,hash).toArray()[0]
    if(req.method==='PUT'){
      const size=Number(req.headers.get('Content-Length'))
      if(!Number.isSafeInteger(size)||size<16||size>(kind==='video'?25:5)*1024*1024)return http(413)
      const body=await req.arrayBuffer()
      if(body.byteLength!==size || await digest(body)!==hash)return http(422)
      if(!data())this.ctx.storage.transactionSync(()=>{
        this.db.exec('DELETE FROM pieces WHERE kind=?',kind)
        for(let n=0;n<size;n+=chunk)this.db.exec('INSERT INTO pieces VALUES(?,?,?)',kind,n/chunk,body.slice(n,n+chunk))
        this.db.exec('INSERT OR REPLACE INTO stock VALUES(?,?,?)',kind,hash,size)
      })
      return http(204)
    }
    const file=data()
    if(!file)return http(404)
    // A HEAD read verifies stored chunks too, not just the initial upload receipt.
    const body=new Blob(this.db.exec('SELECT bytes FROM pieces WHERE kind=? ORDER BY n',kind).toArray().map(p=>p.bytes))
    if(body.size!==file.size || await digest(await body.arrayBuffer())!==hash)return http(503)
    const headers={'Content-Length':String(file.size),'X-File-SHA256':hash}
    if(req.method==='HEAD')return http(200,null,headers)
    if(req.method==='GET')return http(200,body,headers)
    return http(405)
  }
}
