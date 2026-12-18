import {stockPath} from './inventory.mjs'
import {digest} from './gift.mjs'
export {Inventory} from './inventory.mjs'
export {Dispatch} from './control.mjs'

const reply=status=>new Response(null,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}})
const control=env=>env.CONTROL.get(env.CONTROL.idFromName('ledger-v1'))
export default {
  async fetch(req,env){
    const url=new URL(req.url)
    try{
      const header=req.headers.get('Authorization')||''
      if(url.protocol!=='https:' || url.search || !/^Bearer [\w-]{43}$/.test(header) ||
        !env.OP_HASH || (await digest(header.slice(7)))!==env.OP_HASH)return reply(404)
      const stock=stockPath.exec(url.pathname)
      if(stock && ['HEAD','PUT'].includes(req.method)){
        const vault=env.STOCK.get(env.STOCK.idFromName(stock[1]))
        return vault.fetch('https://internal'+url.pathname,{method:req.method,body:req.body})
      }
      if(req.method!=='POST' || !['/status','/probe','/pause','/enable','/inspect','/hold','/revoke','/handoff'].includes(url.pathname))return reply(404)
      const length=Number(req.headers.get('Content-Length'))
      if(!Number.isSafeInteger(length)||length<2||length>512||req.headers.get('content-type')!=='application/json')return reply(400)
      const body=await req.text()
      return control(env).fetch('https://internal'+url.pathname,{method:'POST',body})
    }catch{return reply(503)}
  }
}
