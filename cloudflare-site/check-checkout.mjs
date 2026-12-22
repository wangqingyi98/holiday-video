// Local browser fixtures only. Never open an actual provider or initiate a transaction.
import {createRequire} from 'node:module'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core')
const b=await chromium.launch({headless:true,executablePath:process.env.CHROME})
const origin='https://trywonderpost.com'
try{
 const p=await b.newPage({viewport:{width:360,height:740},serviceWorkers:'block'})
 const errors=[],orders=[],visits=[],counts=[]
 p.on('pageerror',e=>errors.push(e.message))
 p.setDefaultTimeout(6000)
 await p.route('**/*',async r=>{
   const u=new URL(r.request().url())
   if(u.origin==='https://pancake.waffo.ai')return r.fulfill({body:'Intercepted',contentType:'text/html'})
   if(u.origin!==origin)return r.abort()
   if(u.pathname==='/api/checkout'){
     orders.push(r.request().postDataJSON())
     return r.fulfill({json:{url:'https://pancake.waffo.ai/store/mock',returnId:'abc'}})
   }
   if(u.pathname==='/api/payment-status')return r.fulfill({json:{state:'paid_review'}})
   if(u.pathname==='/journey'){
     visits.push(r.request().postDataJSON())
     return r.fulfill({status:204})
   }
   if(u.pathname==='/events'){counts.push(r.request().postData());return r.fulfill({status:204})}
   const file='public'+u.pathname+(u.pathname.endsWith('/')?'index.html':'')
   const data=await readFile(file).catch(()=>null)
   return data?r.fulfill({body:data,contentType:({html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript'})[file.split('.').pop()]||'application/octet-stream'}):r.abort()
 })
 for(const [plan,codes] of [['single',['WB-11']],['family',['WB-11','WB-23']]]){
   await p.goto(origin+'/')
   await p.click('[data-plan="'+plan+'"]')
   if(plan==='family')await p.click('#review')
   await p.click('#review')
   await p.waitForSelector('#payNow')
   assert.match(await p.innerText('#payNow'),plan==='family'?/7\.99/:/4\.99/)
   assert(await p.locator('#payNow').evaluate(el=>el.getBoundingClientRect().right<=innerWidth))
   await p.click('#payNow')
   await p.waitForURL('https://pancake.waffo.ai/store/mock')
   assert.deepEqual(orders.at(-1).codes,codes)
   assert.deepEqual(Object.keys(orders.at(-1)).sort(),['codes','token','visit'])
   await p.goto(origin+'/paid/?r=abc')
   await p.getByText('Payment confirmed').waitFor()
   await p.goto(origin+'/paid/?r=unknown')
   await p.getByText('Check your Waffo receipt').waitFor()
 }
 await p.goto(origin+'/')
 await p.click('[data-plan="custom"]')
 assert.equal(await p.locator('#payNow').count(),0)
 assert.equal(orders.length,2)
 assert(visits.some(v=>v.events.some(([a])=>a==='checkout_clicked')))
 assert(visits.every(v=>v.page==='home'&&!JSON.stringify(v).includes('WB-')))
 for(const order of orders)assert.deepEqual(Object.keys(order.visit).sort(),['entry','source'])
 const settings=origin+'/internal-test/'
 await p.goto(settings+'?test=1#enable')
 assert.match(await p.innerText('#state'),/未开启/)
 assert.equal((await p.context().cookies(origin)).length,0)
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await p.click('#toggle')
 assert.match(await p.innerText('#state'),/已开启/)
 const marker=(await p.context().cookies(origin)).find(c=>c.name==='__Host-wp_selftest')
 assert(marker&&marker.secure&&marker.value==='1'&&marker.sameSite==='Lax'&&marker.path==='/')
 assert(marker.expires-Date.now()/1000>604700&&marker.expires-Date.now()/1000<=604805)
 const before=[visits.length,counts.length]
 for(const prefix of ['','/de','/es','/ja']){
   for(const path of ['/','/call/','/nice-list-certificate/','/watch/mia/','/watch/avery/','/compare/santa-calls/']){
     await p.goto(origin+prefix+path)
     assert.equal(await p.evaluate(()=>typeof window.wpTrack),'function')
     assert.equal(await p.evaluate(()=>window.wpVisit),undefined)
   }
 }
 await p.goto(origin+'/')
 await p.click('[data-plan="single"]')
 await p.click('#review')
 await p.click('#payNow')
 await p.waitForURL('https://pancake.waffo.ai/store/mock')
 assert.equal(orders.length,3)
 assert.equal(orders[2].visit,undefined)
 assert.deepEqual(orders[2].codes,['WB-11'])
 assert.deepEqual([visits.length,counts.length],before)
 await p.goto(settings)
 await p.click('#toggle')
 assert.match(await p.innerText('#state'),/未开启/)
 await p.goto(origin+'/call/')
 assert.equal(visits.length,before[0]+1)
 assert.equal(counts.length,before[1]+1)
 console.log('OK: explicit per-browser switch, 24 pages, local-only checkout and resuming measurement')
 assert.deepEqual(errors,[])
 console.log('OK: mobile single/family checkout, codes only, return checks and custom separation')
}finally{await b.close()}
