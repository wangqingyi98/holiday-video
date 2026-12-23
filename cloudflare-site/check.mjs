import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {readFileSync,existsSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core')
const site=new URL('./public/',import.meta.url)
const shots=process.env.QA_DIR
const server=createServer((req,res)=>{
 const url=new URL(req.url,'http://localhost')
 if(url.pathname==='/gift/'){res.writeHead(301,{Location:'/'+url.search}).end();return}
 if(['/events','/journey'].includes(url.pathname)&&req.method==='POST'){res.writeHead(204).end();return}
 const f=new URL('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''),site)
 if(!f.href.startsWith(site.href)||!existsSync(f)){res.writeHead(404).end();return}
 const buf=readFileSync(f),type={html:'text/html; charset=utf-8',mp4:url.pathname.startsWith('/gift/audio/')?'audio/mp4':'video/mp4',css:'text/css',js:'text/javascript',webp:'image/webp',svg:'image/svg+xml'}[f.href.split('.').pop()]
 const start=Number(req.headers.range?.match(/^bytes=(\d+)-/)?.[1]||0)
 res.writeHead(req.headers.range?206:200,{'Content-Type':type||'text/plain','Content-Length':buf.length-start,'Accept-Ranges':'bytes',
   ...(req.headers.range?{'Content-Range':'bytes '+start+'-'+(buf.length-1)+'/'+buf.length}:{})}).end(buf.subarray(start))
})
await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
const origin='http://127.0.0.1:'+server.address().port
let browser
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROME})
 const issues=[]
 const p=await browser.newPage()
 p.setDefaultTimeout(5000)
 p.on('pageerror',e=>issues.push(e.message))
 p.on('response',r=>{if(r.status()>=400)issues.push(r.status()+' '+r.url())})
 p.on('request',r=>{if(!r.url().startsWith(origin+'/'))issues.push('unexpected request '+r.url().slice(0,40))})
 const goto=route=>p.goto(origin+route)
 const shot=async key=>{if(shots){mkdirSync(shots,{recursive:true});await p.screenshot({path:join(shots,key+'.png'),fullPage:false})}}
 for(const [width,height] of [[320,568],[667,375],[390,844],[768,1024],[1366,860]]){
  await p.setViewportSize({width,height})
  for(const route of ['/','/call/','/nice-list-certificate/','/gift/','/privacy/','/use/','/terms/','/refunds/']){
   await goto(route)
   const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth)
   if(overflow>1)issues.push(route+' overflow '+overflow+'px at '+width)
   if(['/', '/call/', '/gift/', '/nice-list-certificate/'].includes(route)){
    assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),'https://trywonderpost.com'+(route==='/gift/'?'/':route))
    if([390,1366].includes(width))await shot((route.split('/')[1]||'home')+width)
   }
  }
 }
 console.log('40 layouts checked',issues)
 await p.setViewportSize({width:390,height:844})
 await goto('/gift/')
 assert.equal(await p.locator('#stock option').count(),7)
 await goto('/')
 assert.equal(await p.locator('#questions details').count(),18)
 assert(!/orders are closed|their name/i.test(await p.innerText('main')))
 assert(await p.evaluate(()=>document.querySelector('#plans').getBoundingClientRect().top>=document.querySelector('#trial').getBoundingClientRect().bottom))
 const faq=await p.evaluate(()=>JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent).mainEntity)
 assert.deepEqual(faq.map(i=>[i.name,i.acceptedAnswer.text]),await p.locator('#questions details').evaluateAll(ds=>ds.map(d=>[d.querySelector('summary').textContent,d.querySelector('p').textContent])))
 assert.equal(await p.locator('a[href*="pancake.waffo.ai"]').count(),0)

 await p.click('#sample')
 for(const sample of ['mia-help','avery-brave']){
  if(sample==='avery-brave')await p.click('#swapSample')
  await p.waitForFunction(key=>{const v=document.querySelector('#body video');return v&&v.currentSrc.endsWith(key+'.mp4')&&v.currentTime>0&&Math.abs(v.duration-35)<0.2},sample)
 }
 await p.click('#close')
 await p.click('#averySample')
 await p.waitForFunction(()=>document.querySelector('#body video')?.currentSrc.endsWith('avery-brave.mp4'))
 await p.click('#close')
 for(const [name,scene] of [['Mia','help'],['Avery','brave']]){
  await p.selectOption('#stock',name)
  await p.selectOption('#moment',scene)
  await p.click('#trial')
  const call=p.frameLocator('#theater iframe')
  await call.locator('[data-s="0"]').click()
  await call.locator('#start').click()
  await call.locator('#answer').click()
  const video=call.locator('#movie')
  await video.evaluate(v=>{v.playbackRate=8})
  await call.locator('#gift').click({timeout:17000})
  const report=await video.evaluate(v=>[v.duration,v.currentSrc,v.ended])
  assert(Math.abs(report[0]-35)<0.2&&report[1].endsWith(name.toLowerCase()+'-'+scene+'.mp4')&&report[2])
  assert((await call.locator('#letter svg').textContent()).includes('Dear '+name))
  await p.click('#exit')
  await p.locator('#theater iframe').waitFor({state:'detached'})
 }
 console.log('Both 35-second calls played through to letters, preview first, FAQ matches schema')
 const requests=[]
 const trackGift=r=>{if(![origin+'/events',origin+'/journey'].includes(r.url()))requests.push(r)}
 p.on('request',trackGift)


 const names=await p.locator('#stock option').allTextContents()
 const scenes=await p.locator('#moment option').evaluateAll(els=>els.map(el=>el.value))
 assert.deepEqual([names.length,scenes.length],[7,6])
 const scripts=new Set()
 for(const name of names){
  await p.selectOption('#stock',name)
  for(const s of scenes){
   await p.selectOption('#moment',s)
   if(s==='eve')await p.check('#eve')
   assert.equal(await p.innerText('#problem'),'')
   const v=await p.innerText('#voice')
   assert(v.includes(name)&& (await p.locator('#mini').textContent()).includes('Dear '+name))
   scripts.add(v)
   await p.click('#review')
   const code='WB-'+(names.indexOf(name)+1)+(scenes.indexOf(s)+1)
   const mail=new URL(await p.locator('#orderEmail').getAttribute('href'))
   assert.equal(mail.protocol,'mailto:')
   assert.equal(mail.pathname,'support@trywonderpost.com')
   assert.equal(mail.searchParams.get('subject'),'Wonderpost gift '+code)
   assert(mail.searchParams.get('body').includes(code)&&!decodeURIComponent(mail.href).includes(name))
   assert((await p.innerText('#body')).includes('$4.99'))
   await p.click('#close')
  }
 }
 assert.equal(scripts.size,42)
 await p.selectOption('#stock','Oliver')
 await p.fill('#note','Oliver helped me fold the laundry.')
 await p.click('#hear')
 await p.waitForFunction(()=>document.querySelector('#hearRow audio')?.currentTime>0)
 assert((await p.locator('#hearRow audio').getAttribute('src')).endsWith('/audio/oliver.mp4'))
 assert(!await p.isVisible('#panel'))
 await p.waitForFunction(()=>document.querySelector('#confirmSound')?.disabled===false)
 await p.click('#confirmSound')
 await p.click('#trial')
 const frame=p.frameLocator('#theater iframe')
 await frame.locator('[data-s="0"]').click()
 await frame.locator('#start').click()
 await frame.locator('#answer').click()
 await frame.locator('#gift').click({timeout:18000})
 await frame.locator('#letter svg').waitFor()
 const lines=await frame.locator('#letter svg text').allTextContents()
 assert(lines.join(' ').includes('Oliver helped me fold the laundry.'))
 await frame.locator('#print').click()
 await p.locator('#theater').waitFor({state:'hidden'})
 await p.click('#review')
 assert((await p.innerText('#body')).includes('Pronunciation confirmed.'))
 const orderLink=decodeURIComponent(await p.locator('#orderEmail').getAttribute('href'))
 assert(!/Oliver|laundry/.test(orderLink))
 await p.locator('#orderEmail').scrollIntoViewIfNeeded()
 await shot('order390')
 await p.click('#close')
 await p.click('[data-plan=custom]')
 await p.fill('#personal','Sophia')
 await p.fill('#pronunciation','so-FEE-uh')
 await p.fill('#script','You did so well this year.')
 await p.fill('#note','You learned to dance.')
 await p.click('#review')
 assert.equal(await p.locator('#orderEmail').count(),0)
 assert((await p.innerText('#body')).includes('$9.99'))
 const text=await p.innerText('#body')
 assert(text.includes('so-FEE-uh')&&text.includes('You did so well')&&text.includes('You learned to dance.'))
 await p.getByText('Ask about custom videos',{exact:true}).click()
 assert(!await p.locator('#panel').isVisible())
 const contact=await p.locator('#custom a.btn').getAttribute('href')
 assert(!contact.includes('Sophia')&&!contact.includes('dance')&&contact.includes('support@trywonderpost.com'))

 await p.click('[data-plan=family]')
 await p.click('#second')
 await p.selectOption('#stock','Oliver')
 await p.click('#review')
 assert.equal(await p.locator('#orderEmail').count(),0)
 assert((await p.innerText('#problem')).includes('different name'))
 await p.selectOption('#stock','Avery')
 await p.fill('#note','Avery tried a new dance.')
 await p.click('#review')
 const familyLink=decodeURIComponent(await p.locator('#orderEmail').getAttribute('href'))
 assert(familyLink.includes('WB-36 + WB-23')&&!/Oliver|Avery|dance|laundry/.test(familyLink))
 assert((await p.innerText('#body')).includes('$7.99'))
 const family=await p.innerText('#body')
 assert(family.includes('Oliver')&&family.includes('Avery')&&family.includes('Your selection codes will be sent to Waffo when you open checkout.') && await p.isVisible('#payNow'))
 await p.getByRole('button',{name:'Read letter'}).last().click()
 assert((await p.locator('#proof').textContent()).includes('Avery tried a new dance.'))
 const letterPdf=await p.pdf({preferCSSPageSize:true,printBackground:true})
 assert.equal(letterPdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,1)
 p.off('request',trackGift)
 assert(requests.every(r=>r.method()==='GET' && (!new URL(r.url()).search ||
    /\/gift\/player\.(js|html)\?v=20261223-2$/.test(r.url())) &&
    /^\/gift\/((clips|audio)\/oliver\.mp4|player\.html|player\.js|letter\.js|catalog\.js)$/.test(new URL(r.url()).pathname)))
 console.log('42 scripts and email codes, Oliver recording and letter, pronunciation, custom, family, printing and privacy passed')
 await goto('/#certificate')
 await p.waitForURL(origin+'/nice-list-certificate/')
 for(const route of ['/nice-list-certificate/']){
  await goto(route)
  const requests=[]
  const track=r=>{if(![origin+'/events',origin+'/journey'].includes(r.url()))requests.push(r.url())}
  p.on('request',track)
  await p.fill('#name','Wren')
  await p.fill('#detail','You helped a friend.')
  await p.click('#form button')
  assert((await p.innerText('#note')).includes('Wren'))
  const [download]=await Promise.all([p.waitForEvent('download'),p.click('#saveCard')])
  const bytes=readFileSync(await download.path())
  assert.deepEqual([bytes.readUInt32BE(16),bytes.readUInt32BE(20)],[1500,2100])
  if(route!=='/'){
   await shot('certificate-result')
   for(const format of ['A4','Letter']){
    const doc=await p.pdf({format,printBackground:true})
    assert.equal(doc.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length,1)
   }
   await p.click('#edit')
   assert(await p.isVisible('#form'))
  }
  p.off('request',track)
  assert.deepEqual(requests,[])
 }
 console.log('PNG, private form and single-page printing passed')
 for(const name of ['Mia','Avery']){
  await goto('/call/')
  await p.click('#'+name.toLowerCase())
  await p.click('#start')
  await p.click('#wait .back')
  await p.click('[data-s="0"]')
  await p.click('#start')
  await p.click('#answer')
  await p.waitForFunction(()=>document.getElementById('movie').currentTime>0.15)
  const url=await p.locator('#movie').evaluate(v=>{v.currentTime=v.duration-0.4;return v.currentSrc})
  assert(url.endsWith('/'+name.toLowerCase()+'.mp4'))
  await p.click('#gift')
  assert(await p.isVisible('#giftpage'))
  console.log(name,'played through end, certificate opened')
 }
 assert.deepEqual(issues,[])
}finally{await browser?.close();server.closeAllConnections();server.close()}
