// Run from cloudflare-site with CHROME and PLAYWRIGHT_MODULE. This test
// blocks all real analytics, payments, external browsing and mail, including on the live origin.
import {setup} from './test-browser.mjs'
import assert from 'node:assert/strict'
const {browser,local,close}=await setup()
const origin=process.env.UI_ORIGIN||local
const short=process.env.ONLY_READY_VOICES==='1'&&origin===local
const langs=['es','de','ja']
const names=['Mia','Avery','Oliver','Emma','Noah','Olivia','Liam']
const stories=['help','tidy','brave','effort','eve','turns']
const failures=[],issues=[]
const controls=['en','es','de','ja']
let count=0
const statusOnly='9'.repeat(32)
async function scenario(lang,task,work){
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,
  locale:lang,acceptDownloads:true,serviceWorkers:'block',reducedMotion:'reduce'})
 const page=await ctx.newPage()
 const calls=[],events=[],requests=[],network=[],errors=[]
 const suffix='-'+lang.toUpperCase(), home=origin+'/'+lang+'/'
 const ctl={reply:200,state:'paid_review',text:'fixture'}
 const label=lang+' '+task
 let stage='setup'
 const step=x=>{stage=x}
 page.setDefaultTimeout(14000)
 page.on('pageerror',e=>errors.push([e.name,e.message.slice(0,165)]))
 page.on('response',response=>{
  const u=new URL(response.url())
  if(response.status()>=400&&u.origin===origin&&!u.pathname.startsWith('/api/'))network.push(response.status()+' '+u.pathname)
 })
 await ctx.route('**/*',async route=>{
  const req=route.request()
  const u=new URL(req.url())
  const key=u.pathname
  if(u.origin==='https://pancake.waffo.ai'&&key==='/wp-test-only'){
    return route.fulfill({status:200,contentType:'text/html',body:'<!doctype html><title>Mock only</title><p>Offline navigation fixture.</p>'})
  }
  if(u.origin!==origin){
    if(!['static.cloudflareinsights.com','challenges.cloudflare.com'].includes(u.hostname))network.push('unexpected origin '+u.hostname)
    return route.abort()
  }
  if(key==='/journey')return route.fulfill({status:204})
  if(key==='/events'){
    events.push(req.postData())
    return route.fulfill({status:204})
  }
  if(['/api/checkout','/api/payment-status'].includes(key)){
    const body=req.postDataJSON()
    calls.push([key,body])
    if(req.method()!=='POST'||u.search||req.headers().referer)network.push('request shape '+key)
    if(key==='/api/checkout'){
      return route.fulfill({status:ctl.reply,json:{url:ctl.reply===201?'https://example.invalid/':'https://pancake.waffo.ai/wp-test-only',returnId:statusOnly}})
    }
    return route.fulfill({status:200,json:{state:ctl.state}})
  }
  if(!['GET','HEAD'].includes(req.method())||key.startsWith('/api/')){network.push('blocked '+key);return route.abort()}
  requests.push(u.pathname+u.search)
  return route.continue()
 })
 const open=async sub=>{const res=await page.goto(home+sub,{waitUntil:'domcontentloaded'});assert.equal(res.status(),200)}
 const click=async s=>page.locator(s).first().click()
 const visible=async s=>page.locator(s).first().waitFor({state:'visible'})
 const choice=()=>page.inputValue('#stock')
 const checkChoice=async name=>{
  await visible('#stock');assert.equal(await choice(),name)
  assert.equal(new URL(page.url()).pathname,'/'+lang+'/')
  assert(!new URL(page.url()).search.toLowerCase().includes(name.toLowerCase()))
 }
 try{
  await work({lang,page,open,click,visible,events,calls,ctl,suffix,home,step,choice,checkChoice})
  assert(!JSON.stringify([events,requests,calls]).includes('SecretPhrase'))
  assert.equal(network.length,0,'network '+JSON.stringify(network))
  assert.equal(errors.length,0,'runtime '+JSON.stringify(errors))
  assert(events.every(v=>/^[a-z_]+\|[a-z]+\|[a-z0-9]+$/.test(v)),'analytics format')
  console.log('OK',label)
  count++
 }catch(e){
  const reasons=[e.name,e.message.split('\n').slice(0,4).join(' ').slice(0,155)]
  console.log('FAILED',label,stage,reasons,errors.slice(0,2),network.slice(0,4))
  failures.push([label,stage,reasons])
  if(process.env.QA_DIR)await page.screenshot({path:process.env.QA_DIR+'/'+lang+'-'+task+'.png'}).catch(()=>{})
 }finally{await ctx.close()}
}
const tasks={
 async store({lang,page,open,click,visible,events,calls,suffix,step}){
  await open('');await visible('#stock')
  await click('header .badge')
  assert.equal(new URL(page.url()).hash,'#personalize')
  assert(await page.locator('#hear').evaluate(b=>b.getBoundingClientRect().bottom<=innerHeight))
  assert.deepEqual(await page.locator('#stock option').evaluateAll(x=>x.map(o=>o.value)),names)
  assert.deepEqual(await page.locator('#moment option').evaluateAll(x=>x.map(o=>o.value)),stories)
  for(const [i,name] of names.entries()){
   if(short&&i>=2)continue
   step('stock '+name)
   await page.selectOption('#stock',name)
   await page.selectOption('#moment','effort')
   await click('#hear')
   await page.waitForFunction(()=>document.querySelector('#hearRow audio')?.currentTime>.05)
   const audio=await page.locator('#hearRow audio').evaluate(a=>[new URL(a.currentSrc).pathname,a.duration])
   const clip='/'+lang+'/gift/clips/'+name.toLowerCase()
   assert.equal(audio[0],'/'+lang+'/gift/audio/'+name.toLowerCase()+'.mp4')
   assert(Math.abs(audio[1]-10)<.15)
   const display=(await page.textContent('#stock option:checked')).split(' · ')[0]
   const stop={es:'Detener el saludo',de:'Gruß stoppen',ja:'再生を停止'}[lang]
   assert.equal(await page.textContent('#hear'),stop)
   assert((await page.textContent('#heard')).includes(display))
   await page.fill('#note','SecretPhrase')
   assert.equal(await page.textContent('#hear'),stop)
   await page.fill('#note','')
   await click('#trial')
   const frame=page.frameLocator('#theater iframe')
   assert.equal(await page.locator('#hearRow audio').count(),0)
   await frame.locator('[data-s="30"]').click()
   assert.match(await frame.locator('#start').textContent(),/30/)
   await frame.locator('[data-s="0"]').click()
   assert.equal(await frame.locator('#start').textContent(),{es:'Simular llamada ahora',de:'Jetzt klingeln lassen',ja:'今すぐ着信音を鳴らす'}[lang])
   await frame.locator('#preview').click()
   const m=frame.locator('#movie')
   await frame.getByText(/00:0[1-9]/).waitFor({state:'visible'})
   const [uri,sec]=await m.evaluate(v=>[new URL(v.currentSrc).pathname,v.duration])
   assert.equal(uri,clip+'.mp4')
   assert(Math.abs(sec-audio[1])<.15)
   await click('#exit')
   await page.waitForFunction(()=>!document.querySelector('#theater iframe'))
   for(const [j,k] of stories.entries()){
    if(k==='eve'&&i>0)continue
    step('review '+name+' '+k)
    await page.selectOption('#moment',k)
    await click('#review')
    if(k==='eve'){
     assert(!(await page.isVisible('#panel')))
     assert((await page.innerText('#problem')).trim())
     await page.check('#eve');await click('#review')
    }
    await visible('#choiceCode')
    assert((await page.innerText('#choiceCode')).includes('WB-'+(i+1)+(j+1)+suffix))
    assert((await page.locator('.selected-language').innerText()).trim())
    await click('#close')
   }
  }
  for(const [button,video] of [['#sample','mia-help'],['#averySample','avery-brave']]){
   step('full '+video)
   await click(button)
   const v=page.locator('#panel video')
   await v.evaluate(m=>m.play())
   const x=await v.evaluate(m=>[new URL(m.currentSrc).pathname,m.duration,m.textTracks[0]?.language])
   assert.deepEqual(x,['/'+lang+'/gift/samples/'+video+'.mp4',35,lang])
   await click('#close')
  }
  assert(events.some(t=>t.startsWith('name_preview_played|')))
  assert(!calls.length)
 },
 async custom({page,lang,open,click,visible,calls,step}){
  await open('');await visible('#stock')
  await click('[data-plan=custom]')
  assert(!await page.isVisible('#hear'))
  await click('#review')
  assert(await page.innerText('#problem'))
  await page.fill('#personal',lang==='ja'?'さくら':'Sofía')
  await page.fill('#script','SecretPhrase')
  await click('#review');await visible('#orderEmail')
  const mail=new URL(await page.getAttribute('#orderEmail','href'))
  assert.equal(mail.protocol,'mailto:');assert.equal(mail.pathname,'support@trywonderpost.com')
  assert(mail.searchParams.get('subject').includes('Custom '+lang.toUpperCase()))
  assert(!decodeURIComponent(mail.href).includes('SecretPhrase'))
  assert.equal(await page.locator('#panel .orderRequest button').count(),0)
  await click('#close')
  let asked=false
  page.once('dialog',async d=>{asked=d.type()==='confirm';await d.dismiss()})
  step('switch protects draft')
  await click('.wp-langs a[lang=en]')
  assert(asked)
  assert.equal(await page.inputValue('#script'),'SecretPhrase')
  assert.equal(calls.length,0)
 },
 async call({page,lang,open,click,events,checkChoice,step}){
  await open('call/')
  for(const name of ['mia','avery']){
   step('call '+name)
   await click('#'+name)
   await click('[data-s="0"]');await click('#start');await click('#answer')
   await page.waitForFunction(()=>document.querySelector('#movie').currentTime>.24)
   const info=await page.locator('#movie').evaluate(m=>[new URL(m.currentSrc).pathname,m.duration,m.textTracks[0].language])
   assert.deepEqual(info,['/'+lang+'/'+name+'.mp4',20,lang])
   const movie=page.locator('#movie')
   // The local fixture supports byte ranges. Real CDN responses may be
   // non-seekable, so verify natural playback all the way through on the web.
   if(origin===local)await movie.evaluate(v=>v.currentTime=19.65)
   await page.locator('#gift').waitFor({state:'visible',timeout:origin===local?14000:55000})
   assert(await movie.evaluate(v=>v.ended&&v.currentTime>=19.9&&!v.error),'playback must finish')
   await click('#gift')
   await page.locator('#card').waitFor({state:'visible'})
   await click('#closeCard')
   if(name==='mia')await page.locator('#end .back').last().click()
  }
  step('call to store')
  await click('#giftNext');await checkChoice('Avery')
  assert.equal(await page.inputValue('#moment'),'brave')
  for(const e of ['call_answered','call_completed','gift_cta_clicked','view_home'])assert(events.some(t=>t.startsWith(e+'|call|')),e)
 },
 async certificate({page,lang,open,click,visible,events,checkChoice,step}){
  await open('nice-list-certificate/')
  await page.fill('#name',lang==='ja'?'エイブリー':'Avery')
  await page.fill('#detail','SecretPhrase')
  await click('#form button')
  await visible('#saveCard')
  const [dl]=await Promise.all([page.waitForEvent('download'),click('#saveCard')])
  assert(!dl.suggestedFilename().includes('Avery'))
  assert.equal(await dl.failure(),null)
  assert.deepEqual(await page.locator('#card').evaluate(c=>[c.width,c.height]),[1500,2100])
  assert((await page.pdf({preferCSSPageSize:true,printBackground:true})).length>10000)
  step('certificate to store')
  await click('#giftNext');await checkChoice('Avery')
  for(const e of ['certificate_created','certificate_downloaded','gift_cta_clicked','view_home'])assert(events.some(t=>t.startsWith(e+'|certificate|')),e)
 },
 async compare({page,open,click,step}){
  await open('compare/santa-calls/')
  for(const [k,n] of Object.entries({ring:2,hear:4,save:2,wish:1,all:6})){
   step(k);await click('button[data-filter='+k+']')
   assert.equal(await page.locator('tr[data-options]:visible').count(),n)
  }
 },
 async watch({page,lang,open,click,checkChoice,step}){
  for(const name of ['Mia','Avery']){
   const path='watch/'+name.toLowerCase()+'/'
   step(path);await open(path)
   const video=page.locator('video')
   await video.evaluate(v=>{v.textTracks[0].mode='showing';return v.play()})
   await page.waitForFunction(()=>{const m=document.querySelector('video');return m.currentTime>.1&&m.textTracks[0].cues?.length>=8})
   assert.deepEqual(await video.evaluate(v=>[v.textTracks[0].language,v.duration]),[lang,35])
   await click('#sampleGift');await checkChoice(name)
   await open(path);await click('.wp-langs a[lang=en]');await page.waitForURL(origin+'/'+path)
   assert.equal(await page.getAttribute('html','lang'),'en')
  }
 },

 async checkout({page,lang,open,click,visible,home,calls,ctl,step,suffix}){
  await open('');await visible('#stock')
  for(const family of [false,true]){
   step(family?'family review':'single review')
   await page.selectOption('#stock','Mia')
   await page.selectOption('#moment','help')
   if(family){
    await click('[data-plan=family]')
    await click('#second')
    await page.selectOption('#stock','Mia');await click('#review')
    assert((await page.innerText('#problem')).trim())
    await page.selectOption('#stock','Avery');await page.selectOption('#moment','brave')
   }
   await page.fill('#note','SecretPhrase')
   await click('#review')
   await visible('#choiceCode')
   const codes=(family?['WB-11','WB-23']:['WB-11']).map(a=>a+suffix)
   assert((await page.innerText('#choiceCode')).includes(codes.join(' + ')))
   const btn='#panel .orderRequest button.cta'
   assert((await page.innerText(btn)).replace(',','.').includes(family?'7.99':'4.99'))
   const first=calls.length
   step('gateway rejection and retry')
   for(const reject of [503,201]){
    ctl.reply=reject
    await click(btn)
    await page.waitForFunction(sel=>!document.querySelector(sel).disabled,btn)
    assert.equal(page.url(),home)
   }
   ctl.reply=200
   step('mock checkout')
   const navigation=page.waitForURL('https://pancake.waffo.ai/wp-test-only')
   await click(btn);await navigation
   assert.equal(calls.length-first,3)
   const body=calls[first][1]
   assert.deepEqual(Object.keys(body).sort(),['codes','token','visit'])
   assert.deepEqual(body.codes,codes)
   assert.match(body.token,/^[a-f0-9]{64}$/)
   assert.equal(body.visit.entry,'home')
   for(const [endpoint,post] of calls.slice(first)){assert.equal(endpoint,'/api/checkout');assert.deepEqual(post,body)}
   step('payment status')
   for(const state of ['paid_review','check','refunded']){
    ctl.state=state
    await open('paid/?r='+statusOnly)
    await page.waitForFunction(()=>document.readyState==='complete')
    if(state==='paid_review')await page.waitForFunction(v=>document.querySelector('#status').textContent.includes(v),codes.join(' + '))
    else await page.waitForFunction(s=>document.querySelector('#title').textContent===t[s],state==='check'?'manual':'refunded')
    assert.deepEqual(calls.at(-1),['/api/payment-status',{codes,token:body.token}])
   }
   const before=calls.length
   await open('paid/?r='+'1'.repeat(32))
   await page.waitForFunction(()=>document.querySelector('#title').textContent===t.receipt)
   assert.equal(calls.length,before)
   await open('');await visible('#stock')
  }
 }
}
try{
 const chosen=process.env.UI_CASES?.split(',')||Object.keys(tasks)
 for(const task of chosen){
  assert(Object.hasOwn(tasks,task))
  for(const lang of langs)await scenario(lang,task,tasks[task])
 }
 console.log(count+' language scenarios passed. All payments intercepted, no emails sent.')
 assert.equal(failures.length,0)
}finally{await close()}
