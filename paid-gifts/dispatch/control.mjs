import {DurableObject} from 'cloudflare:workers'
import {Engine} from './engine.mjs'
import {Hold} from './gift.mjs'

const reply=(value,status=200)=>Response.json(value,{status,
  headers:{'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}})

export class Dispatch extends DurableObject {
  constructor(ctx,env){
    super(ctx,env)
    this.engine=new Engine(ctx.storage.sql,env)
  }
  async alarm(){
    // Only explicitly activated sessions arm this recurring alarm. Leave a
    // watchdog in place if a D1 read or a provider request fails partway.
    await this.ctx.storage.setAlarm(Date.now()+90_000)
    const more=await this.engine.tick()
    const active=this.engine.flag().since
    const pending=this.engine.one("SELECT 1 FROM jobs WHERE probe=0 AND issued=1 AND revoked=0 AND expires>?",this.engine.now())
    if(active||pending)await this.ctx.storage.setAlarm(Date.now()+(more?5000:60000))
    else await this.ctx.storage.deleteAlarm()
  }
  async fetch(req){
    const e=this.engine
    try{
      const body=await req.json()
      const path=new URL(req.url).pathname
      if(path==='/probe')return reply(await e.probe(body))
      if(path==='/enable'){
        await e.enable(body.confirm)
        await this.ctx.storage.setAlarm(Date.now()+5000)
      }else if(path==='/pause')e.pause()
      else if(['/inspect','/hold','/revoke','/handoff'].includes(path)){
        if(typeof body.order!=='string'||!/^[A-Za-z0-9][A-Za-z0-9_-]{5,79}$/.test(body.order))return reply({},400)
        if(path==='/handoff')return reply(await e.handoff(body.order,body.contactHash))
        // A desk reservation cannot interrupt a queued or in-flight send.
        if(path==='/hold'&&(!body.onlyUntracked||!e.job(body.order)))e.hold(body.order,'operator')
        if(path==='/revoke'){
          e.withdraw(body.order,'operator')
          await e.cancel(body.order)
        }
        if(path==='/inspect')await e.checkReceipt(body.order)
        return reply(e.inspect(body.order))
      }else if(path!=='/status')return reply({},404)
      return reply({...await e.status(),alarmAt:Math.floor((await this.ctx.storage.getAlarm()||0)/1000)})
    }catch(err){return reply({},err instanceof Hold?409:503)}
  }
}
