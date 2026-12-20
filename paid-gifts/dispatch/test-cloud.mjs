// Run here with the bundled worker.js, optionally --local-alarm or --all-stock.
// Two real local Workers, D1, real 35-second private stock, network disabled.
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {randomBytes,randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {catalog,digest} from './gift.mjs'
const {Miniflare,convertV4MiniflareOptions}=createRequire(import.meta.url)(
  process.env.MINIFLARE_MODULE||'../../.wonderpost/cf-tools/node_modules/miniflare')
const allStock=process.argv[3]==='--all-stock'
const armed=allStock||process.argv[3]==='--local-alarm'
const language=process.argv[4]??'en'
assert(['en','es','de','ja'].includes(language))
const SKUs=allStock?Object.keys(catalog).filter(c=>(catalog[c].lang||'en')===language):['WB-11','WB-23','WB-76']
const operator=randomBytes(32).toString('base64url'),secret='q'.repeat(43)
const owner='fixture@example.org'
const testMail=new Map()
let external=0
const deny=()=>{external++;return new Response(null,{status:403})}
const mf=new Miniflare(convertV4MiniflareOptions({
  host:'127.0.0.1',port:0,workers:[
    {name:'dispatch',compatibilityDate:'2026-06-01',modules:true,
      script:readFileSync(resolve(process.argv[2]),'utf8'),bindings:{
        OP_HASH:await digest(operator),LIVE:armed?'on':'off',TEST_TO_HASH:await digest(owner),
        RESEND_KEY:'re_Fixture',DELIVERY_KEY:secret},
      durableObjects:{CONTROL:{className:'Dispatch',useSQLite:true},STOCK:{className:'Inventory',useSQLite:true}},
      d1Databases:{FUNNEL:'fixture'},
      serviceBindings:{DELIVERY:'delivery'},
      outboundService:async req=>{
        if(req.method==='GET' && req.url.startsWith('https://api.resend.com/emails/'))
          return Response.json({id:req.url.split('/').at(-1),last_event:'delivered'})
        if(req.url!=='https://api.resend.com/emails' || req.method!=='POST')return deny()
        const id=req.headers.get('Idempotency-Key')
        if(!id||testMail.has(id))return deny()
        testMail.set(id,await req.json())
        return Response.json({id:randomUUID()})
      }},
    {name:'delivery',compatibilityDate:'2026-06-01',modules:true,
      script:readFileSync('../worker.mjs','utf8'),bindings:{ADMIN_HASH:await digest(secret)},
      durableObjects:{ORDERS:{className:'GiftOrder',useSQLite:true}},
      outboundService:deny,serviceBindings:{ASSETS:req=>new Response('test')}}
  ]
}))
const auth={Authorization:'Bearer '+operator}
const call=(path,body={},headers=auth)=>mf.dispatchFetch('https://local.example'+path,{
    method:'POST',headers:{...headers,'Content-Type':'application/json'},body:JSON.stringify(body)})
let stage='setup'
try{
  await mf.ready
  const d1=await mf.getD1Database('FUNNEL','dispatch')
  await d1.exec('CREATE TABLE wp_sales(ref TEXT,state TEXT,plan TEXT,codes TEXT,created INT,changed INT,ord TEXT,event TEXT,payment TEXT);\nCREATE TABLE wp_delivery_contact(ref TEXT,ord TEXT,email TEXT);')
  stage='guards'
  assert.equal((await call('/status',{},{})).status,404)
  if(!armed)assert.equal((await call('/enable',{confirm:'new-paid-orders-only'})).status,409)
  assert.equal((await call('/probe',{plan:'family',email:'other@example.org'})).status,409)
  assert.equal((await call('/probe',{plan:'custom',email:owner})).status,409)
  assert.equal((await call('/handoff',{order:'LocalFixtureA1',contactHash:await digest(owner)})).status,409)
  const status=await (await call('/status')).json()
  assert(status.connected && !status.active && status.live===armed && status.probeEnabled===!armed)
  assert.deepEqual(status.sales,{verified:0,preCutover:0,flagged:0,refunded:0})
  for(const code of SKUs){
    const {name,scene,lang}=catalog[code]
    for(const [kind,file] of [['video','video.mp4'],['card','certificate.pdf']]){
      stage='seed '+code+' '+kind
      const u='https://local.example/stock/'+code+'/'+kind
      const folder=lang?'i18n-v2/review/'+lang+'/'+code.slice(0,5):'v2/review/'+name+'-'+scene
      const data=readFileSync('../../.wonderpost/stock/'+folder+'/'+file)
      assert.equal(await digest(data),catalog[code][kind])
      assert.equal((await mf.dispatchFetch(u,{method:'PUT',body:data.slice(0,100),headers:auth})).status,422)
      assert.equal((await mf.dispatchFetch(u,{method:'PUT',body:data,headers:auth})).status,204)
      assert.equal((await mf.dispatchFetch(u,{method:'HEAD',headers:auth})).headers.get('X-File-SHA256'),catalog[code][kind])
      assert.equal((await mf.dispatchFetch(u,{headers:auth})).status,404)
      assert.equal((await mf.dispatchFetch(u,{method:'HEAD'})).status,404)
    }
  }
  if(allStock){
    // Real files, throwaway database, provider intercepted in this process.
    // Exercise alarms, storage, service binding, all links and the actual email bodies.
    assert.equal(SKUs.length,42)
    const pairs=new Map()
    const delivery=await mf.getWorker('delivery')
    assert.equal((await call('/enable',{confirm:'new-paid-orders-only'})).status,200)
    await new Promise(resolve=>setTimeout(resolve,1200))
    const cases=[...Array.from({length:21},(_,i)=>[SKUs[i],SKUs[i+21]]),[SKUs[0]]]
    for(const [i,codes] of cases.entries()){
      const plan=codes.length===2?'family':'single'
      const order='LocalOrder_'+language+i
      const ref='WP-'+codes.map(c=>c.slice(3)).join('-')+'-'+i.toString(16).padStart(32,'0')
      const addr='fixture+'+i+'@example.org'
      pairs.set(addr,{order,codes})
      await d1.prepare("INSERT INTO wp_delivery_contact VALUES(?,?,?)").bind(ref,order,addr).run()
      await d1.prepare("INSERT INTO wp_sales VALUES(?,'paid_review',?,?,unixepoch(),unixepoch(),?,?,?)")
        .bind(ref,plan,codes.join(','),order,'TestEvent_'+i,'TestPayment_'+i).run()
    }
    const seen=new Set()
    const until=Date.now()+360000
    while(seen.size<cases.length){
      stage='waiting for local alarms'
      assert(Date.now()<until,'timeout')
      await new Promise(resolve=>setTimeout(resolve,1000))
      const status=await (await call('/status')).json()
      assert(!status.counts.manual&&!status.counts.retry,JSON.stringify(status.reasons))
      for(const payload of testMail.values()){
        assert.equal(payload.to.length,1)
        const addr=payload.to[0],{order,codes}=pairs.get(addr)
        if(seen.has(order))continue
        stage='delivery '+codes.join(' ')
        assert(payload.html.includes('<html lang="'+language+'">'))
        assert(!payload.text.includes('{{')&&!payload.html.includes('{{')&&!payload.subject.includes('[Test]'))
        const state=await (await call('/inspect',{order})).json()
        if(state.stage==='sending')continue
        assert(state.receipt&&state.stage==='accepted'&&state.attempts===1&&state.slots===codes.length*2)
        const links=Array.from(payload.html.matchAll(/href="([^"]+)"/g),m=>m[1])
        assert.equal(new Set(links).size,3*codes.length)
        assert(links.every(h=>payload.text.includes(h)))
        for(const [i,code] of codes.entries()){
          const {name,scene,video,card,lang,cues}=catalog[code]
          const [action,vid,pdf]=links.slice(i*3,i*3+3)
          const [url,fragment]=action.split('#')
          assert.equal(fragment,lang)
          assert(payload.html.includes(name)&&payload.text.includes(name))
          const detail=await (await delivery.fetch(url+'details')).json()
          assert.equal(detail.lang,lang)
          assert.deepEqual(detail.cues,cues)
          assert(detail.name===name&&detail.scene===scene&&Date.parse(detail.expiresAt)===state.expires*1000)
          assert(vid===url+'download.mp4'&&pdf===url+'card.pdf')
          for(const [link,sha] of [[vid,video],[pdf,card],[url+'video.mp4',video]]){
            const response=await delivery.fetch(link)
            assert(response.status===200&&await digest(await response.arrayBuffer())===sha)
          }
        }
        seen.add(order)
        console.log('Matched',...codes)
      }
    }
    assert.equal((await (await call('/pause')).json()).active,false)
    assert.equal(testMail.size,cases.length)
    assert.equal(external,0)
    assert.equal((await d1.prepare("SELECT count(*) n FROM wp_sales WHERE state='paid_review'").first()).n,cases.length)
    console.log(language,'42/42 via local D1 alarms, 21 family and 1 single intercepted, 129 call/download actions, zero external requests.')
  }else if(armed){
    // Disposable database only. Exercise the actual timer path with no direct call to process().
    const insert=async (order,offset,code='11')=>d1.prepare(
      "INSERT INTO wp_sales VALUES(?,'paid_review','single',?,unixepoch()+?,unixepoch(),?,'fixture','fixture')")
      .bind('WP-'+code+'-'+order.slice(-1).repeat(32),'WB-'+code,offset,order).run()
    await insert('LocalFixtureA1',-3600)
    const enable=await call('/enable',{confirm:'new-paid-orders-only'})
    assert.equal(enable.status,200)
    assert.equal((await enable.json()).active,true)
    assert.equal((await call('/probe',{plan:'single',email:owner})).status,409)
    const order='LocalFixtureB2'
    await d1.prepare("INSERT INTO wp_delivery_contact VALUES(?,?,?)")
      .bind('WP-11-'+'2'.repeat(32),order,owner).run()
    await new Promise(r=>setTimeout(r,1150))
    await insert(order,0)
    const waitForStage=async goal=>{
      for(let i=0;i<36;i++){
        const current=await (await call('/inspect',{order})).json()
        if(current.stage===goal)return
        if(current.stage==='manual')throw Error(current.reason)
        await new Promise(resolve=>setTimeout(resolve,500))
      }
      throw Error('Alarm did not reach '+goal)
    }
    stage='timed delivery'
    await waitForStage('accepted')
    assert.equal((await (await call('/inspect',{order:'LocalFixtureA1'})).json()).stage,'untracked')
    const after=await (await call('/status')).json()
    assert.deepEqual(after.sales,{verified:2,preCutover:1,flagged:0,refunded:0})
    assert(after.lastScan>=after.since && after.alarmAt>after.since)
    assert.equal((await (await call('/hold',{order,onlyUntracked:true})).json()).stage,'accepted')
    assert.equal((await (await call('/hold',{order:'LocalFixtureA1',onlyUntracked:true})).json()).stage,'manual')
    assert.equal(testMail.size,1)
    assert((await d1.prepare('SELECT state FROM wp_sales WHERE ord=?').bind(order).first()).state==='paid_review')
    stage='pause and refund'
    assert.equal((await (await call('/pause')).json()).active,false)
    await d1.prepare("UPDATE wp_sales SET state='refunded',changed=unixepoch() WHERE ord=?").bind(order).run()
    await insert('LocalFixtureC3',0)
    await waitForStage('revoked')
    assert.equal(testMail.size,1)
    assert.equal((await (await call('/inspect',{order:'LocalFixtureC3'})).json()).stage,'untracked')
    assert.equal(external,0)
    console.log('Local timer passed: no backfill, one synthetic automatic send, payment state retained, pause stops new sales, refund still revokes.')
  }else{
  const delivery=await mf.getWorker('delivery')
  for(const plan of ['single','family']){
    stage='probe '+plan
    for(let i=0;i<2;i++){
      const result=await (await call('/probe',{plan,email:owner})).json()
      assert.equal(result.stage,'accepted',JSON.stringify(result))
      assert.equal(result.attempts,1)
      assert.equal(result.slots,plan==='single'?2:4)
    }
    assert.equal((await call('/handoff',{order:'WPQA-20261218-'+plan,contactHash:await digest(owner)})).status,409)
    const payload=[...testMail.values()].at(-1)
    assert.deepEqual(payload.to,[owner])
    const links=Array.from(payload.html.matchAll(/href="([^"]+)"/g),x=>x[1])
    const expected=plan==='single'?['WB-11']:['WB-23','WB-76']
    assert.equal(links.length,expected.length*3)
    assert(links.every(h=>payload.text.includes(h)))
    for(const [i,code] of expected.entries()){
      const item=catalog[code]
      const [url,vid,card]=links.slice(i*3,i*3+3)
      const details=await (await delivery.fetch(url+'details')).json()
      assert(details.name===item.name && details.scene===item.scene)
      assert(Math.abs(Date.parse(details.expiresAt)-Date.now()-30*86400000)<60000)
      for(const [link,key] of [[vid,'video'],[card,'card'],[url+'video.mp4','video']]){
        const res=await delivery.fetch(link)
        assert.equal(res.status,200)
        assert.equal(await digest(await res.arrayBuffer()),item[key])
      }
    }
    const withdrawn=await (await call('/revoke',{order:'WPQA-20261218-'+plan})).json()
    assert.equal(withdrawn.stage,'revoked')
    for(const [i,l] of links.entries())assert.equal((await delivery.fetch(l+(i%3===0?'details':''))).status,404)
  }
  assert.equal(testMail.size,2)
  assert.equal(external,0)
  console.log('Offline Workers passed. D1 guards, private stock, two synthetic receipts, duplicates, 9 matched actions, replay files, 30-day TTL and revocation.')
  }
}catch(err){
  console.error('Offline cloud check stopped at',stage,err.name,String(err.message).replace(/https\S+/g,'(private)').slice(0,175))
  process.exitCode=1
}finally{await mf.dispose()}
