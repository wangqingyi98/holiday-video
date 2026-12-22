import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core')
const origin=new URL(process.argv[2]).origin
const preview=origin.endsWith('.trywonderpost.pages.dev')
const b=await chromium.launch({executablePath:process.env.CHROME,headless:true})
try{
  const p=await b.newPage({viewport:{width:390,height:844}})
  p.setDefaultTimeout(45000)
  const errors=[],events=[]
  p.on('pageerror',e=>errors.push(e.message))
  if(!preview)await p.route(origin+'/journey',r=>r.fulfill({status:204}))
  if(!preview)await p.route(origin+'/events',r=>r.fulfill({status:204}))
  p.on('request',q=>{
    if(q.url()!==origin+'/events')return
    if(q.headers().referer||q.headers().cookie)errors.push('unexpected headers')
    events.push(q.postData())
  })
  // Navigation may detach the old document before a keepalive response arrives.
  p.on('response',r=>{
    if(r.url()!==origin+'/events')return
    if(r.status()!==204)errors.push('event '+r.status())
  })
  const shot=async name=>{if(process.env.QA_DIR)await p.screenshot({path:process.env.QA_DIR+'/'+name+'.png'})}
  async function layout(){
    for(const [width,height] of [[320,568],[667,375],[390,844]]){
      await p.setViewportSize({width,height})
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
      assert(await p.locator('#giftNext').isVisible())
      assert(await p.locator('#giftNext').evaluate(a=>a.scrollWidth<=a.clientWidth))
    }
  }
  await p.goto(origin+'/nice-list-certificate/?utm_source=pinterest')
  for(const name of ['TestKid','Emma']){
    await p.fill('#name',name)
    await p.fill('#detail','You shared a book.')
    await p.click('#form button')
    await layout()
    if(name==='TestKid'){
      assert.match(await p.innerText('#giftNext'),/7 names/)
      await p.click('#edit')
    }
  }
  await p.locator('#giftOffer').scrollIntoViewIfNeeded()
  await shot('certificate')
  await Promise.all([p.waitForEvent('download'),p.click('#saveCard')])
  await p.click('#giftNext')
  await p.waitForSelector('#stock')
  assert.equal(await p.inputValue('#stock'),'Emma')
  assert(!p.url().includes('Emma'))
  await p.click('#hear')
  await p.waitForFunction(()=>document.querySelector('#body video')?.currentTime>0.1)
  await p.click('#close')
  // Suppress mailto navigation, retaining only the site’s click handler.
  await p.evaluate(()=>document.addEventListener('click',e=>{if(e.target.closest('a[href^="mailto:"]'))e.preventDefault()},true))
  await p.click('#custom a.btn')
  for(const name of ['Mia','Avery']){
    await p.goto(origin+'/watch/'+name.toLowerCase()+'/')
    await p.click('#sampleGift')
    await p.waitForSelector('#stock')
    assert.equal(await p.inputValue('#stock'),name)
    assert.equal(p.url(),origin+'/#personalize')
  }
  await p.goto(origin+'/call/?utm_source=pinterest',{waitUntil:'domcontentloaded'})
  await p.click('#avery')
  await p.click('#parentPreview')
  await p.waitForSelector('#stock')
  assert.equal(await p.inputValue('#stock'),'Avery')
  assert.equal(new URL(p.url()).search,'?via=call&src=pinterest')
  assert.equal(new URL(p.url()).hash,'#personalize')
  await p.goto(origin+'/call/?utm_source=pinterest',{waitUntil:'domcontentloaded'})
  await p.click('#avery')
  await p.click('[data-s="0"]')
  await p.click('#start')
  await p.click('#answer')
  await p.waitForFunction(()=>document.querySelector('#movie').currentTime>0.1)
  await p.locator('#movie').evaluate(v=>{v.playbackRate=4})
  await p.waitForSelector('#giftNext')
  assert.equal(await p.getAttribute('#fullStory','href'),'/watch/avery/')
  await layout()
  await shot('call')
  await p.click('#giftNext')
  await p.waitForSelector('#stock')
  assert.equal(await p.inputValue('#stock'),'Avery')
  await p.waitForLoadState('networkidle')
  console.log(events,errors)
  assert.deepEqual(errors,[])
  assert.deepEqual(events.filter(e=>!e.startsWith('view_')).sort(),['certificate_created','certificate_created','certificate_downloaded','gift_cta_clicked','name_preview_played','order_inquiry_started'].map(e=>e+'|certificate|pinterest').concat(['call_answered','call_completed','gift_cta_clicked','gift_cta_clicked'].map(e=>e+'|call|pinterest')).sort())
}finally{await b.close()}
