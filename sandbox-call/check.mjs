import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {createDemo, fixtures} from './demo.mjs'
import {once} from 'node:events'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core')
const orders=fixtures()
const server=createDemo(orders).listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true})
try{
  const errors=[]
  for(const [i,name] of ['Mia','Avery'].entries()){
    const p=await browser.newPage({viewport:i?{width:320,height:568}:{width:390,height:844},hasTouch:true,isMobile:true})
    p.setDefaultTimeout(5000)
    p.on('pageerror',err=>errors.push(err.message))
    const click=id=>p.locator(id).click()
    const visible=id=>p.locator(id).waitFor({state:'visible'})
    const snap=async id=>{
      await visible('#'+id)
      if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/'+name+'-'+id+'.png'})
      assert(await p.locator('#'+id).evaluate(el=>el.scrollWidth<=el.clientWidth+1&&el.scrollHeight<=el.clientHeight+1),id+' overflow')
    }
    await p.goto(origin)
    await p.getByText('Open '+name+'’s test email').click()
    const url=p.url()
    await snap('mail')
    await click('#setup')
    await snap('home')
    await click('[data-s="30"]')
    await click('#start')
    await visible('#wait')
    await click('#wait .back')
    await click('#preview')
    await p.waitForFunction(()=>document.querySelector('video').currentTime>0)
    await click('#hang')
    await visible('#home')
    await click('[data-s="0"]')
    await click('#start')
    await snap('ring')
    await click('#ring .back')
    if(!i)await click('[data-s="10"]')
    await click('#start')
    await p.locator('#answer').click({timeout:14000})
    await p.waitForFunction(()=>document.querySelector('video').currentTime>.5)
    await snap('call')
    const duration=await p.locator('video').evaluate(v=>v.duration)
    console.log(name,'playing',duration)
    await p.locator('#end').waitFor({state:'visible',timeout:30000})
    assert(await p.locator('video').evaluate(v=>v.ended))
    await snap('end')
    await click('#gift')
    await visible('#giftpage')
    await p.waitForTimeout(650)
    await snap('giftpage')
    const text=await p.locator('#letter').textContent()
    assert(text.includes('Dear '+name)&&text.includes(i?'snowman':'bedtime story'))
    const pdf=await p.pdf({preferCSSPageSize:true,printBackground:true})
    assert.equal(pdf.toString('latin1').match(/\/MediaBox/g).length,1)
    await click('#closeCard')
    await click('#again')
    await p.waitForFunction(()=>document.querySelector('video').currentTime>.2&&!document.querySelector('video').ended)
    await click('#hang')
    await click('#end .back')
    await click('#inbox')
    await click('#read')
    await click('#closeCard')
    await visible('#mail')
    const media=url+'movie.mp4'
    const response=await fetch(media,{headers:{Range:'bytes=0-15'}})
    assert.equal(response.status,206)
    assert.equal((await response.arrayBuffer()).byteLength,16)
    assert.equal((await fetch(url+'?name=Other')).status,404)
    const initial={...orders[i]}
    for(const blocked of [{paid:false},{approved:false},{refunded:true},{expires:0}]){
      Object.assign(orders[i],blocked)
      for(const u of [url,media])assert.equal((await fetch(u)).status,404)
      Object.assign(orders[i],initial)
    }
    if(process.env.OFFLINE){
      await p.goto(pathToFileURL(resolve(process.env.OFFLINE,name+'.html')).href)
      await click('#setup')
      await click('[data-s="0"]')
      await click('#start')
      await click('#answer')
      await p.waitForFunction(()=>document.querySelector('video').currentTime>.2)
      await click('#hang')
      await click('#gift')
      await visible('#giftpage')
    }
    await p.close()
    console.log(name,'passed')
  }
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
  server.close()
}
