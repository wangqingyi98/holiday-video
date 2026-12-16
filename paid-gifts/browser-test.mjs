// Run against the two fictional gifts made by rehearse.py, before withdrawing them.
// Never log a Playwright error message or stack here. They can contain bearer URLs.
import {createRequire} from 'node:module'
import {mkdirSync, readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const mail=new URL('../.wonderpost/delivery-qa/family/message.html',import.meta.url).href
let stage='initialization', browser
const timeout=120_000
const names=['Mia','Avery']
const labels=['Start Santa’s Call','Download Video','Download Keepsake Card']
const failure=err=>{
  const kind=['TimeoutError','AssertionError','TypeError','RangeError','SyntaxError'].includes(err?.name)?err.name:'Error'
  console.error('Family browser QA failed · '+stage+' · '+kind)
  process.exitCode=1
}
async function check(){
  delete process.env.DEBUG
  delete process.env.PWDEBUG
  const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
  const origin=readFileSync(new URL('./deliver.py',import.meta.url),'utf8')
    .match(/^HOST\s*=\s*['"](https:\/\/wonderpost-delivery\.[\w-]+\.workers\.dev)['"]/m)?.[1]
  assert(origin)
  assert(process.env.CHROME && process.env.QA_DIR)
  mkdirSync(process.env.QA_DIR,{recursive:true})
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME})
  const ctx=await browser.newContext({
    viewport:{width:390,height:844},isMobile:true,hasTouch:true,
    locale:'en-US',serviceWorkers:'block',acceptDownloads:false
  })
  const p=await ctx.newPage()
  p.setDefaultTimeout(30_000)
  p.setDefaultNavigationTimeout(timeout)
  // Measure the Web Audio ringtone in the test page without recording device audio.
  await p.addInitScript(()=>{
    const original=AudioContext.prototype.createGain
    window.bellSounded=false
    AudioContext.prototype.createGain=function(){
      const gain=original.call(this)
      const meter=this.createAnalyser()
      gain.connect(meter)
      const signal=new Float32Array(meter.fftSize)
      const timer=setInterval(()=>{
        meter.getFloatTimeDomainData(signal)
        if(signal.some(sample=>Math.abs(sample)>.002))window.bellSounded=true
        if(window.bellSounded || this.state==='closed')clearInterval(timer)
      },30)
      return gain
    }
  })
  let errors=0,blocked=0
  p.on('pageerror',()=>errors++)
  await p.route('**/*',async route=>{
    const req=route.request()
    if(req.url()===mail || (new URL(req.url()).origin===origin && ['GET','HEAD'].includes(req.method())))
      return route.continue()
    blocked++
    return route.abort()
  })
  const shot=async key=>p.screenshot({path:join(process.env.QA_DIR,key+'.png')})
  const roots=new Set()
  for(const [index,name] of names.entries()){
    const at=part=>{stage='gift '+(index+1)+' '+part}
    at('email')
    await p.goto(mail)
    const anchors=p.locator('a')
    assert.equal(await anchors.count(),6)
    assert.deepEqual(await p.locator('h2').allTextContents(),names.map(n=>'A call for '+n))
    assert.deepEqual(await anchors.allTextContents(),[...labels,...labels])
    const [root,video,card]=(await anchors.evaluateAll(els=>els.map(a=>a.href))).slice(index*3,index*3+3)
    assert.equal(new URL(root).origin,origin)
    assert.match(new URL(root).pathname,/^\/g\/[a-zA-Z0-9_-]{43}\/$/)
    assert.equal(root,origin+new URL(root).pathname)
    assert(!roots.has(root))
    roots.add(root)
    assert.equal(video,root+'download.mp4')
    assert.equal(card,root+'card.pdf')
    at('open call')
    await anchors.nth(index*3).click({timeout})
    await p.locator('#home').waitFor({timeout:50_000})
    assert.equal(p.url(),root)
    assert.equal(await p.innerText('#home h1'),'A call for '+name)
    assert.equal(await p.locator('#downloadVideo').evaluate(a=>a.href),video)
    assert.equal(await p.locator('#downloadCard').evaluate(a=>a.href),card)
    assert.equal(await p.locator('#movie').evaluate(v=>v.src),root+'video.mp4')
    at('attachments')
    const ok=await p.evaluate(async()=>{
      const files=[['#downloadVideo','video/mp4'],['#downloadCard','application/pdf']]
      return Promise.all(files.map(async([id,mime])=>{
        const r=await fetch(document.querySelector(id).href,{method:'HEAD',cache:'no-store',signal:AbortSignal.timeout(45_000)})
        return r.status===200 && Number(r.headers.get('content-length'))>0 &&
          r.headers.get('content-type')?.startsWith(mime) && r.headers.get('content-disposition')?.includes('attachment')
      }))
    })
    assert.deepEqual(ok,[true,true])
    if(!index)await shot('paidHome')
    at('cancel delay')
    await p.click('[data-s="30"]')
    await p.click('#start')
    assert.equal(await p.innerText('#wait p'),'Pass the phone to '+name)
    assert(Number(await p.innerText('#count'))>0)
    await p.click('#wait .back')
    at('ring')
    await p.click(index?'[data-s="0"]':'[data-s="10"]')
    await p.click('#start')
    await p.locator('#ring').waitFor()
    assert.equal(await p.innerText('#ring h1'),'Santa Claus')
    at('audible waveform')
    await p.waitForFunction(()=>window.bellSounded,null,{timeout:6000})
    if(!index)await shot('paidRing')
    at('answer and playback')
    await p.click('#answer')
    const started=()=>p.waitForFunction(()=>{
      const v=document.getElementById('movie')
      return !v.paused&&!v.error&&v.videoWidth>0&&v.currentTime>.15&&Math.abs(v.duration-35)<.25
    },null,{timeout})
    await started()
    at('play through ending')
    await p.locator('#movie').evaluate(v=>{v.currentTime=v.duration-1})
    await p.locator('#end').waitFor({timeout})
    assert(await p.locator('#movie').evaluate(v=>v.ended))
    assert.equal(await p.innerText('#end h1'),'Merry Christmas, '+name+'!')
    at('open letter')
    await p.click('#gift')
    await p.locator('#letter svg').waitFor()
    assert((await p.locator('#letter svg').textContent()).includes('Dear '+name+','))
    assert.equal(await p.locator('#print').evaluate(a=>a.href),card)
    if(!index){
      await p.locator('#letter').evaluate(e=>Promise.all(e.getAnimations().map(a=>a.finished)))
      await shot('paidLetter')
    }
    at('replay')
    await p.click('#closeCard')
    await p.click('#again')
    await started()
    assert(await p.locator('#movie').evaluate(v=>v.currentTime<10))
    await p.click('#hang')
    await p.click('#end .back')
    await p.locator('#home').waitFor()
    assert.equal(errors,0)
    assert.equal(blocked,0)
    console.log('Gift '+(index+1)+' passed: attachments, countdown, ringing screen and audio signal, playback, letter and replay.')
  }
  console.log('Family email: 6 verified links, 2 independent calls.')
}
try{await check()}catch(e){failure(e)}
finally{if(browser)await browser.close().catch(()=>failure(new Error()))}
