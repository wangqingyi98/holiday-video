import {checked,prepare,locations,digest,Hold,Retry,validAddress,inventorySize} from './gift.mjs'
import {upload,release,revoke} from './transfer.mjs'
import {message,send,outcome} from './mail.mjs'

// D1 is read-only here. paid_review is written only after the storefront verifies
// the production signature, product, selection, currency, status, price and tax.
// Dispatch and refund handling must never overwrite sales / attribution.
const sale='SELECT s.ref,s.plan,s.codes,s.created,s.changed,s.ord,s.state,s.payment,s.event,c.email '+
  'FROM wp_sales s LEFT JOIN wp_delivery_contact c ON c.ref=s.ref AND c.ord=s.ord '
const day=86400,backoff=[30,120,600]
const safeId=s=>typeof s==='string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{5,79}$/.test(s)
const testPlans={single:'WB-11',family:'WB-23,WB-76'}
const enabled=env=>env.LIVE==='on' && configured(env)
const configured=env=>/^[A-Za-z0-9_-]{43}$/.test(env.DELIVERY_KEY||'')&&
  /^re_[A-Za-z0-9_-]+$/.test(env.RESEND_KEY||'')&&!!env.STOCK&&!!env.DELIVERY&&!!env.FUNNEL
const probeEnabled=env=>configured(env)&&env.LIVE==='off'&&/^[a-f0-9]{64}$/.test(env.TEST_TO_HASH||'')
const fingerprint=async r=>digest(JSON.stringify([r.ref,r.ord,r.payment,r.event,r.email,r.plan,r.codes,r.created,r.changed]))
const phases=['queued','retry','sending']
const negative=['bounced','complained','failed','suppressed','canceled']

export class Engine{
  constructor(sql,env,now=()=>Math.floor(Date.now()/1000),transport=fetch){
    this.sql=sql
    this.env=env
    this.now=now
    this.transport=transport
    this.run('CREATE TABLE IF NOT EXISTS heartbeat(id INTEGER PRIMARY KEY,lastScan INTEGER)')
    this.run('CREATE TABLE IF NOT EXISTS switch(id INTEGER PRIMARY KEY,since INTEGER,cursor INTEGER,lastref TEXT)')
    this.run("INSERT OR IGNORE INTO switch VALUES (1,0,0,'')")
    this.run(`CREATE TABLE IF NOT EXISTS jobs(
      ord TEXT PRIMARY KEY,probe INTEGER NOT NULL,fp TEXT,plan TEXT,created INTEGER,expires INTEGER,
      stage TEXT,reason TEXT DEFAULT '',attempts INTEGER DEFAULT 0,due INTEGER DEFAULT 0,
      receipt TEXT,accepted INTEGER,outcome TEXT DEFAULT '',payload TEXT,issued INTEGER DEFAULT 0,
      checks INTEGER DEFAULT 0,revoked INTEGER DEFAULT 0)`)
    this.run('CREATE TABLE IF NOT EXISTS parts(ord TEXT,slot INTEGER,kind TEXT,sha TEXT,PRIMARY KEY(ord,slot,kind))')
  }
  run(stmt,...args){return this.sql.exec(stmt,...args).toArray()}
  one(stmt,...args){return this.run(stmt,...args)[0]}
  job(id){return this.one('SELECT * FROM jobs WHERE ord=?',id)}
  flag(){return this.one('SELECT * FROM switch WHERE id=1')}
  async status(){
    await this.env.FUNNEL.prepare(sale+'WHERE 0').all()
    const cfg=this.flag()
    // The payment ledger never doubles as the dispatch ledger. Return counts
    // only, so the owner can detect payments spanning the activation boundary.
    const sales=await this.env.FUNNEL.prepare(
      "SELECT COUNT(CASE WHEN state='paid_review' THEN 1 END) AS verified,"+
      " COUNT(CASE WHEN state='paid_review' AND created<=? THEN 1 END) AS preCutover,"+
      " COUNT(CASE WHEN state='check' THEN 1 END) AS flagged,"+
      " COUNT(CASE WHEN state='refunded' THEN 1 END) AS refunded FROM wp_sales"+
      " WHERE state IN ('paid_review','check','refunded')").bind(cfg.since).first()
    const counts={},reasons={}
    for(const r of this.run("SELECT probe,stage,count(*) n FROM jobs GROUP BY probe,stage"))
      counts[(r.probe?'test_':'')+r.stage]=r.n
    for(const r of this.run("SELECT reason,count(*) n FROM jobs WHERE reason<>'' GROUP BY reason"))
      reasons[r.reason]=r.n
    return {connected:true,inventorySize,lastScan:this.one('SELECT lastScan FROM heartbeat WHERE id=1')?.lastScan||0,
      configured:configured(this.env),probeEnabled:probeEnabled(this.env),
      live:!!enabled(this.env),active:!!(enabled(this.env)&&cfg.since),since:cfg.since,counts,reasons,sales}
  }
  inspect(id){
    const job=this.job(id)
    if(!job)return {stage:'untracked'}
    const {stage,reason,attempts,expires,outcome,revoked,receipt}=job
    return {stage,reason,attempts,expires,outcome,revoked:!!revoked,receipt:!!receipt,
      issued:!!job.issued,wait:stage==='manual'?Math.max(0,job.due-this.now()):0,
      slots:this.one('SELECT count(*) n FROM parts WHERE ord=?',id).n}
  }
  // Recovery never sends or changes a job. Require the operator to already know
  // the paid address. Return only stock codes and the original expiration.
  async handoff(id,contactHash){
    const deny=()=>{throw new Hold('manual-check')}
    const eligible=job=>job && !job.probe && job.stage==='manual' && !job.receipt &&
      job.issued && !job.revoked && job.expires>this.now() && job.due<=this.now()
    if(!eligible(this.job(id))||!/^([a-f0-9]{64})$/.test(contactHash||''))deny()
    const row=await this.read(id)
    const codes=checked(row)
    if(await digest(row.email)!==contactHash)deny()
    const fp=await fingerprint(row)
    const job=this.job(id)
    if(!eligible(job)||job.fp!==fp||this.inspect(id).slots!==codes.length*2)deny()
    return {codes,expires:job.expires}
  }
  pause(){
    this.run('UPDATE switch SET since=0')
    // Re-enabling only admits checkouts created after the new cutover.
    this.run("UPDATE jobs SET stage='manual',reason='paused' WHERE probe=0 AND stage IN ('queued','retry','sending') AND receipt IS NULL")
  }
  async enable(confirm){
    if(!enabled(this.env)||confirm!=='new-paid-orders-only'||this.flag().since)throw new Hold('disabled')
    const {stamp}=await this.env.FUNNEL.prepare('SELECT unixepoch() stamp').first()
    if(!Number.isSafeInteger(stamp)||Math.abs(this.now()-stamp)>30)throw new Hold('clock')
    this.run("UPDATE switch SET since=?,cursor=CASE WHEN cursor=0 THEN ? ELSE cursor END WHERE since=0",stamp,stamp)
  }
  hold(id,reason){
    if(!safeId(id))throw new Hold('order')
    this.run("INSERT OR IGNORE INTO jobs(ord,probe,stage,reason,created) VALUES(?,0,'manual',?,?)",id,reason,this.now())
    this.run("UPDATE jobs SET stage='manual',reason=? WHERE ord=? AND stage IN ('queued','retry','sending') AND receipt IS NULL",reason,id)
  }
  async read(id){
    return this.env.FUNNEL.prepare(sale+'WHERE s.ord=?').bind(id).first()
  }
  async admit(r,probe=false,stamp=this.now()){
    if(!safeId(r.ord))return
    const prior=this.job(r.ord)
    if(prior){
      if(!probe&&!prior.probe&&r.state==='refunded')this.withdraw(r.ord,'refund')
      return
    }
    if(!probe&&(!enabled(this.env)||!this.flag().since||r.created<=this.flag().since))return
    try{
      checked(r)
      if(!Number.isSafeInteger(r.changed)||!Number.isSafeInteger(r.created)||r.changed<r.created||
         r.changed>this.now()+30||this.now()-r.changed>=6*3600)throw new Hold('stale')
    }catch(err){
      this.hold(r.ord,r.state==='refunded'?'refund':err instanceof Hold?err.message:'payment')
      return
    }
    const fp=await fingerprint(r)
    if(!probe&&(!enabled(this.env)||!this.flag().since||r.created<=this.flag().since))return
    const now=stamp
    this.run("INSERT OR IGNORE INTO jobs(ord,probe,fp,plan,created,expires,stage) VALUES(?,?,?,?,?,?,'queued')",
      r.ord,+probe,fp,r.plan,now,now+30*day)
  }
  async scan(){
    const cfg=this.flag()
    if(!cfg.cursor)return false
    // Keyset pagination, with a complete-second boundary, no desk limit. Refunds
    // remain eligible for withdrawal after pause; old untracked sales cannot send.
    // Use the database clock that stamps payments, even if the Worker clock is ahead.
    const {results}=await this.env.FUNNEL.prepare(sale+
      "WHERE s.state IN ('paid_review','refunded','check') AND s.changed<=unixepoch()-2 AND "+
      "(s.changed>? OR (s.changed=? AND s.ref>?)) ORDER BY s.changed,s.ref LIMIT 30")
      .bind(cfg.cursor,cfg.cursor,cfg.lastref).all()
    for(const r of results){
      await this.admit(r)
      this.run('UPDATE switch SET cursor=?,lastref=?',r.changed,r.ref)
    }
    this.run('INSERT OR REPLACE INTO heartbeat VALUES(1,?)',this.now())
    return results.length===30
  }
  withdraw(id,reason){
    const job=this.job(id)
    if(!job || job.revoked || job.stage==='revoking')return
    if(!job.issued){
      this.hold(id,reason)
      return
    }
    this.run("UPDATE jobs SET stage='revoking',reason=?,due=0 WHERE ord=?",reason,id)
  }
  async cancel(id){
    const job=this.job(id)
    if(!job || job.stage!=='revoking' || job.due>this.now())return
    this.run('UPDATE jobs SET due=? WHERE ord=?',this.now()+90,id)
    try{
      const gift=await locations(this.env.DELIVERY_KEY,id,job.plan==='family'?2:1)
      await revoke(this.env,gift)
      this.run("UPDATE jobs SET stage='revoked',revoked=1 WHERE ord=?",id)
    }catch{
      this.run("UPDATE jobs SET reason='withdraw-pending',due=? WHERE ord=?",this.now()+120,id)
    }
  }
  async guard(job,fixture){
    const r=job.probe?fixture:await this.read(job.ord)
    if(!job.probe && r?.state==='refunded'){
      this.withdraw(job.ord,'refund')
      throw new Hold('refund')
    }
    const codes=checked(r)
    if(await fingerprint(r)!==job.fp)throw new Hold('order-changed')
    const current=this.job(job.ord)
    const cfg=this.flag()
    if(current?.stage!=='sending'||current.attempts!==job.attempts||current.receipt ||
       job.expires<=this.now() || this.now()-job.created>=6*3600 ||
       (job.probe?!probeEnabled(this.env):(!enabled(this.env)||!cfg.since||r.created<=cfg.since)))
      throw new Hold('stopped')
    return {r,codes}
  }
  async process(id,fixture){
    const prior=this.job(id),now=this.now()
    if(!prior || !phases.includes(prior.stage)||prior.due>now||prior.receipt||!!prior.probe!==!!fixture)return
    if(prior.attempts>=4 || now-prior.created>=6*3600){
      this.hold(id,'retry-limit')
      return
    }
    // Synchronous lease before any await. After a restart or lost HTTP response
    // a retry uses exactly the same link tokens, expiration, body and mail key.
    this.run("UPDATE jobs SET stage='sending',attempts=attempts+1,due=? WHERE ord=?",now+180,id)
    const job=this.job(id)
    try{
      const {r,codes}=await this.guard(job,fixture)
      const gift=await prepare(this.env.DELIVERY_KEY,id,codes,job.expires)
      const payload=JSON.stringify(message(r.email,gift,job.probe))
      const hash=await digest(payload)
      if(job.payload && job.payload!==hash)throw new Hold('payload-changed')
      const key='wp-gift-v2/'+await digest(id)
      this.run('UPDATE jobs SET payload=? WHERE ord=?',hash,id)
      await upload(this.env,gift,codes,(slot,kind,sha)=>{
        const exists=this.one('SELECT sha FROM parts WHERE ord=? AND slot=? AND kind=?',id,slot,kind)
        if(exists && exists.sha!==sha)throw new Hold('part-changed')
        this.run('INSERT OR IGNORE INTO parts VALUES(?,?,?,?)',id,slot,kind,sha)
      })
      if(this.inspect(id).slots!==codes.length*2)throw new Hold('incomplete')
      await this.guard(job,fixture)
      this.run('UPDATE jobs SET issued=1 WHERE ord=?',id)
      await release(this.env,gift)
      await this.guard(job,fixture)
      const receipt=await send(this.env.RESEND_KEY,payload,key,this.transport)
      // Persist success before network I/O. A racing refund must not be undone.
      this.run("UPDATE jobs SET receipt=?,accepted=?,outcome='accepted',"+
        "reason=CASE WHEN stage='sending' THEN '' ELSE reason END,"+
        "stage=CASE WHEN stage IN ('revoking','revoked') THEN stage ELSE 'accepted' END,due=0 WHERE ord=?",
        receipt,this.now(),id)
      if(!fixture){
        const latest=await this.read(id)
        if(latest?.state==='refunded')this.withdraw(id,'refund')
      }
    }catch(err){
      const current=this.job(id)
      if(!current.receipt&&current.stage==='sending'&&current.attempts===job.attempts){
        const reason=err instanceof Hold||err instanceof Retry?err.message:'transport'
        if(err instanceof Hold||job.attempts>=4)this.hold(id,reason)
        else this.run("UPDATE jobs SET stage='retry',reason=?,due=? WHERE ord=?",
          reason,this.now()+backoff[job.attempts-1],id)
      }
    }
    await this.cancel(id)
  }
  async checkReceipt(id){
    const j=this.job(id)
    if(!j?.receipt||j.stage!=='accepted')return
    const result=await outcome(this.env.RESEND_KEY,j.receipt,this.transport)
    if(negative.includes(result)){
      this.run("UPDATE jobs SET outcome=?,stage='manual',reason='mail-failed' WHERE ord=? AND stage='accepted'",result,id)
    }else{
      this.run("UPDATE jobs SET outcome=?,checks=checks+1,due=? WHERE ord=? AND stage='accepted'",
        result,this.now()+Math.min(3600,60*(2**j.checks)),id)
    }
  }
  async probe({plan,email}){
    if(!probeEnabled(this.env)||!Object.hasOwn(testPlans,plan)||!validAddress(email)||
        await digest(email)!==this.env.TEST_TO_HASH)throw new Hold('disabled')
    // Two hard-coded test fixtures. No caller-controlled order, selection, URL or recipient.
    const codes=testPlans[plan],id='WPQA-20261218-'+plan
    const stamp=this.job(id)?.created??this.now()
    const fake={ord:id,ref:'WP-'+codes.split(',').map(c=>c.slice(3)).join('-')+'-'+'0'.repeat(32),
      plan,codes,created:stamp,changed:stamp,state:'paid_review',payment:'QA',event:'QA',email}
    await this.admit(fake,true,stamp)
    await this.process(id,fake)
    return this.inspect(id)
  }
  async tick(){
    if(!enabled(this.env))this.pause()
    let backlog=false
    try{backlog=await this.scan()}finally{
      const pending=this.one("SELECT ord FROM jobs WHERE stage='revoking' AND due<=? LIMIT 1",this.now())
      if(pending)await this.cancel(pending.ord)
    }
    if(this.flag().since){
      const next=this.one("SELECT ord FROM jobs WHERE probe=0 AND stage IN ('queued','retry','sending') AND due<=? ORDER BY created LIMIT 1",this.now())
      if(next){
        await this.process(next.ord)
        backlog=true
      }
    }
    const row=this.one("SELECT ord FROM jobs WHERE probe=0 AND stage='accepted' AND checks<9 "+
      "AND outcome IN ('accepted','unknown','sent','delivery_delayed') AND due<=? ORDER BY due LIMIT 1",this.now())
    if(row)await this.checkReceipt(row.ord)
    return backlog
  }
}
