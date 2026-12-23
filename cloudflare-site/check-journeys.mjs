// In-memory only. No production data, visit keys, payment calls or email.
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {runInNewContext} from 'node:vm'
import {readFileSync} from 'node:fs'
import {observe,listVisits} from './journeys.mjs'
import {onRequest} from './functions/events.js'
const origin='https://trywonderpost.com'
const sql=new DatabaseSync(':memory:')
const db={
  prepare(q){
    let args=[]
    return {bind(...v){args=v;return this},run(){return sql.prepare(q).run(...args)},all(){return {results:sql.prepare(q).all(...args)}}}
  },
  batch(list){return list.map(x=>x.run())}
}
const post=(data,{site=origin,from=site,country='US',headers={},path='/journey',verifiedBot=false}={})=>{
  const body=JSON.stringify(data)
  const req=new Request(site+path,{method:'POST',headers:{Origin:from,'Content-Type':'application/json','Content-Length':String(Buffer.byteLength(body)),...headers},body})
  Object.defineProperty(req,'cf',{value:{country,botManagement:{verifiedBot}}})
  return observe(req,db).then(r=>r.status)
}
const read=async()=>await listVisits(db)
const sample={tab:'0'.repeat(32),step:1,page:'call',entry:'call',source:'gmail',lang:'en',seconds:0,events:[],rev:1}
assert.equal((await observe(new Request(origin+'/journey'),db)).status,405)
for(const headers of [{},{Authorization:'Bearer '+'0'.repeat(64)}]){
  const res=await onRequest({request:new Request(origin+'/events?report=visits',{headers}),env:{FUNNEL:db}})
  assert.equal(res.status,403)
  assert.match(res.headers.get('Cache-Control'),/no-store/)
}
for(const [options,code] of [[{from:'https://other.invalid'},403],[{path:'/journey?name=test'},403],
  [{headers:{'Sec-Fetch-Site':'cross-site'}},403],[{headers:{'Content-Length':'4000'}},413],
  [{headers:{'Content-Type':'text/plain'}},415],[{headers:{'Sec-GPC':'1'}},204],
  [{headers:{'User-Agent':'Googlebot'}},204],[{headers:{DNT:'1'}},204],
  [{site:'https://test.trywonderpost.pages.dev'},204]])assert.equal(await post(sample,options),code)
assert.deepEqual((await read()).visits,[])
// Bot flags and privacy signals must also bypass conversion writes. A short direct visit is valid.
const writes=[]
async function count(headers={},verifiedBot=false,site=origin){
  const body='view_home|home|direct'
  const request=new Request(site+'/events',{method:'POST',headers:{Origin:site,'Content-Length':String(body.length),...headers},body})
  Object.defineProperty(request,'cf',{value:{botManagement:{verifiedBot}}})
  const FUNNEL={prepare(){return {bind(...args){return {run(){writes.push(args)}}}}}}
  assert.equal((await onRequest({request,env:{FUNNEL}})).status,204)
}
for(const [headers,verifiedBot] of [
  ...['Googlebot/2.1','Google-InspectionTool/1.0','AhrefsSiteAudit','HeadlessChrome/144.0','Lighthouse','Slackbot-LinkExpanding 1.0','ChatGPT-User/1.0','LinkPreview/1.0','meta-externalagent/1.1'].map(ua=>[{'User-Agent':ua},false]),
  [{'User-Agent':'Mozilla/5.0'},true],[{'Sec-GPC':'1'},false],[{DNT:'1'},false]
]){
  await count(headers,verifiedBot)
  assert.equal(await post(sample,{headers,verifiedBot}),204)
}
assert.deepEqual(writes,[])
assert.deepEqual((await read()).visits,[])
await count({'User-Agent':'Mozilla/5.0 Chrome/143.0'},false,'https://test.trywonderpost.pages.dev')
await count({'User-Agent':'Mozilla/5.0 GSA/300.0'})
await count({'User-Agent':'Mozilla/5.0 (Linux; Android 11; CUBOT X50) Chrome/130.0'})
await count({'User-Agent':'Mozilla/5.0 Safari Technology Preview/214'})
assert.deepEqual(writes.map(x=>x[0]),['preview','production','production','production'])
assert.equal(await post({...sample,seconds:1,source:'direct'},{country:'JP'}),204)
assert.equal((await read()).visits[0].seconds,1)
sql.exec('DELETE FROM wp_journey')
for(const bad of [{name:'not allowed'},{email:'test@example.invalid'},{page:'/gift/private/'},
  {tab:'nonrandom'},{source:'https://mail.google.com/'},{lang:'ru'},{rev:0},{seconds:-1},{step:101},
  {events:[['paid',0]]},{events:[['checkout',0]]},{events:[['order_inquiry_started',1]]},
  {events:[['call_answered',0,'extra']]},{events:Array(25).fill(['call_started',0])}]){
  assert.equal(await post({...sample,...bad}),400)
}
const call={...sample,rev:3,seconds:24,events:[['call_started',1],['call_answered',3],['call_completed',23],['gift_cta_clicked',24]]}
assert.equal(await post(call),204)
assert.equal(await post(sample),204)
assert.equal(await post(call),204)
assert.equal(await post({...call,rev:4,seconds:12,events:[]}),204)
assert.equal(await post({...sample,step:2,page:'home',seconds:10,events:[['name_preview_played',4]]}),204)
const {visits}=await read()
assert.equal(visits.length,1)
assert.equal(visits[0].country,'US')
assert.equal(visits[0].seconds,34)
assert.deepEqual(visits[0].pages.map(p=>p.page),['call','home'])
assert.deepEqual(visits[0].pages[0].events,call.events)
assert(!JSON.stringify(visits).includes(sample.tab))
assert(!sql.prepare('SELECT * FROM wp_journey').all().some(r=>r.sid===sample.tab))
sql.exec("UPDATE wp_journey SET updated=unixepoch()-604801")
assert.deepEqual((await read()).visits,[])
for(let i=1;i<203;i++)await post({...sample,tab:i.toString(16).padStart(32,'0')})
const capped=await read()
assert(capped.more);assert.equal(capped.visits.length,200)
assert.equal(await observe(new Request(origin+'/journey',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','Content-Length':'200'},body:JSON.stringify(sample)}),{}).then(r=>r.status),503)

const code=readFileSync('public/funnel.js','utf8')
const storage=new Map()
let now=Date.now()
function run(path,ref,{gpc=false,dnt=false,deny=false,offline=false}={}){
  const signals={},requests=[],totals=[]
  const add=(name,fn)=>{signals[name]=fn}
  const window={addEventListener:add,setInterval:fn=>add('tick',fn)}
  const document={referrer:ref,hidden:false,querySelectorAll:()=>[],addEventListener:add}
  const sessionStorage={getItem:k=>{if(deny)throw Error();return storage.get(k)},setItem:(k,v)=>{if(deny)throw Error();storage.set(k,v)},removeItem:k=>storage.delete(k)}
  runInNewContext(code,{window,document,location:new URL(path,origin),sessionStorage,URL,URLSearchParams,
    navigator:{globalPrivacyControl:gpc,doNotTrack:dnt?'1':'0'},crypto,Date:{now:()=>now},
    fetch:(url,opts)=>{
      if(offline)throw Error()
      assert.equal(opts.credentials,'omit');assert.equal(opts.referrerPolicy,'no-referrer')
      assert.equal(opts.keepalive,true)
      if(url==='/journey')requests.push(JSON.parse(opts.body))
      if(url==='/events')totals.push(opts.body)
      return Promise.resolve()
    }})
  return {window,document,requests,totals,signals,last:()=>requests.at(-1)}
}
const first=run('/call/?query=do-not-store','https://mail.google.com/mail/u/private#secret')
assert.equal(first.last().source,'gmail')
assert.equal(first.last().seconds,0)
now+=3000;first.window.wpTrack('call_answered')
now+=5000;first.document.hidden=true;first.signals.visibilitychange()
assert.equal(first.last().seconds,8)
now+=150000;first.signals.tick()
assert.equal(first.last().seconds,8)
first.document.hidden=false;first.signals.visibilitychange()
now+=4000;first.signals.pagehide()
assert.equal(first.last().seconds,12)
const next=run('/de/',origin+'/call/')
assert.equal(next.last().tab,first.last().tab)
assert.equal(next.last().step,2)
assert.equal(next.last().lang,'de')
assert.equal(next.last().entry,'call')
next.signals.change({target:{id:'stock',value:'DO NOT STORE'}})
assert.deepEqual(next.last().events,[['name_selected',0]])
assert.deepEqual(Object.keys(next.window.wpVisit).sort(),['entry','source'])
assert(!/private|secret|do.not.store/i.test(JSON.stringify([first.requests,next.requests,[...storage]])))
for(let i=0;i<8;i++){now+=15000;next.signals.tick()}
assert.equal(next.last().seconds,60)
next.signals.pagehide()
first.signals.pageshow({persisted:true})
assert.equal(first.last().step,3)
assert.equal(first.last().tab,next.last().tab)
now+=1801000;first.signals.pointerdown()
assert.equal(first.last().step,1)
assert.notEqual(first.last().tab,next.last().tab)
assert.equal(first.last().source,'direct')
assert.equal(run('/watch/avery/','https://www.google.com/').last().source,'google')
assert.equal(run('/','https://mail.google.com/',{deny:true}).last().source,'gmail')
assert.doesNotThrow(()=>run('/',origin,{offline:true}).window.wpTrack('call_answered'))
for(const flags of [{gpc:true},{dnt:true}]){
  const p=run('/',origin,flags)
  assert.equal(p.requests.length,0)
  assert.equal(p.window.wpVisit,undefined)
  assert.equal(storage.size,0)
}
// A second window may enable exclusion without a visibility or focus event in the first.
for(const action of ['tick','click']){
  const page=run('/call/','')
  page.document.cookie='other=foo; __Host-wp_selftest=10'
  now+=15000;page.signals.tick()
  assert.equal(page.requests.length,2)
  page.document.cookie='other=foo; __Host-wp_selftest=1; another=1'
  now+=15000
  if(action==='tick')page.signals.tick()
  else page.window.wpTrack('call_answered')
  assert.equal(page.requests.length,2)
  assert.equal(page.window.wpVisit,undefined)
  assert.equal(storage.size,0)
}
// Classify the three preview routes without changing historical aggregate definitions.
for(const home of ['/','/es/','/de/','/ja/']){
  storage.clear()
  const tab=run(home,'')
  tab.signals.change({target:{id:'stock',value:'SecretPhrase'}})
  for(let i=0;i<2;i++)tab.signals.click({target:{closest:()=>({matches:s=>s==='#trial'})}})
  for(const type of [undefined,'sample','call'])tab.window.wpTrack('name_preview_played',type)
  assert.deepEqual(tab.last().events.map(([event])=>event),[
    'name_selected','trial_started','trial_started','name_preview_played','sample_started','call_answered'
  ])
  if(home==='/'){
    for(const type of ['sample','call'])tab.window.wpTrack('sample_started',type)
    assert.deepEqual(tab.last().events.slice(-2).map(([tag])=>tag),['sample_started','call_answered'])
  }
  assert.deepEqual(tab.totals.slice(1),Array(3).fill('name_preview_played|home|direct'))
  assert(!JSON.stringify([tab.requests,tab.totals,...storage]).includes('SecretPhrase'))
  tab.document.cookie='__Host-wp_selftest=1'
  const before=[tab.requests.length,tab.totals.length]
  for(const type of [undefined,'sample','call'])tab.window.wpTrack('name_preview_played',type)
  tab.window.wpTrack('sample_started','sample')
  assert.deepEqual([tab.requests.length,tab.totals.length],before)
}
console.log('Visit privacy, scopes, replay ordering, expiry, timing, return navigation, four-language previews, exclusion and read guards OK')
