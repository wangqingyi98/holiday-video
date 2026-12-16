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
 const f=new URL('.'+url.pathname+(url.pathname.endsWith('/')?'index.html':''),site)
 if(!f.href.startsWith(site.href)||!existsSync(f)){res.writeHead(404).end();return}
 const buf=readFileSync(f),type={html:'text/html; charset=utf-8',mp4:'video/mp4',css:'text/css',js:'text/javascript',webp:'image/webp',svg:'image/svg+xml'}[f.href.split('.').pop()]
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
    assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),'https://trywonderpost.com'+route)
    if([390,1366].includes(width))await shot((route.split('/')[1]||'home')+width)
   }
  }
 }
 console.log('40 layouts checked',issues)
 await p.setViewportSize({width:390,height:844})
 await goto('/gift/')
 assert(await p.locator('figure img').evaluate(el=>el.complete && el.naturalWidth>0))
 const contact=new URL(await p.locator('#custom a.btn').getAttribute('href'))
 assert.equal(contact.protocol,'mailto:')
 assert.equal(contact.pathname,'support@trywonderpost.com')
 assert.equal(contact.searchParams.get('subject'),'Custom Santa video inquiry')
 const names=await p.locator('#first option').allTextContents()
 const messages=await p.locator('#topic option').allTextContents()
 assert.equal(names.length,7);assert.equal(messages.length,6)
 const quotes=new Set()
 for(const name of names){
  await p.selectOption('#first',{label:name})
  for(const label of messages){
   await p.selectOption('#topic',{label})
   const text=await p.innerText('#quote')
   assert(text.includes(name));quotes.add(text)
  }
 }
 assert.equal(quotes.size,42)
 console.log('42 distinct previews')
 for(const route of ['/','/nice-list-certificate/']){
  await goto(route)
  const requests=[]
  const track=r=>requests.push(r.url())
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
