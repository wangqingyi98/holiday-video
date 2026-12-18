// Offline inventory regression. No Waffo, external email, customer or production credentials.
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {createHash,randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'

const require=createRequire(import.meta.url)
const here=p=>fileURLToPath(new URL(p,import.meta.url))
const {Miniflare,convertV4MiniflareOptions}=require(process.env.MINIFLARE_MODULE ||
  here('../.wonderpost/cf-tools/node_modules/miniflare'))
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright-core')
const sha=data=>createHash('sha256').update(data).digest('hex')
const secret=randomBytes(32).toString('base64url')
const catalog=JSON.parse(readFileSync(here('../fulfillment/v2-manifest.json')))
const store=readFileSync(here('../cloudflare-site/public/gift/store.js'),'utf8')
const choices=spawnSync(process.env.PYTHON||'python',['-c',
  'import gift_pick,json; print(json.dumps(gift_pick.CHOICES))'],{cwd:here('../fulfillment/'),encoding:'utf8'})
assert.equal(choices.status,0)
const all=Object.entries(JSON.parse(choices.stdout))
assert.equal(all.length,42)
const phrases={help:'helping at home',tidy:'toys away',brave:'tried something new',
  effort:'wheel',eve:'Christmas Eve',turns:'toy train'}
for(const [code,[name,scene]] of all){
  assert(store.split('const nameCodes={')[1].split('}')[0].split(',').includes(name+':'+code[3]))
  assert(store.split('const sceneCodes={')[1].split('}')[0].split(',').includes(scene+':'+code[4]))
  assert(catalog[name+'-'+scene] && phrases[scene])
}

const types={'index.html':'text/html; charset=utf-8','style.css':'text/css',
             'app.js':'application/javascript','santa.webp':'image/webp'}
const mf=new Miniflare(convertV4MiniflareOptions({
  host:'127.0.0.1',port:0,workers:[{name:'local',compatibilityDate:'2026-06-01',
    modules:true,scriptPath:here('worker.mjs'),bindings:{ADMIN_HASH:sha(secret)},
    durableObjects:{ORDERS:{className:'GiftOrder',useSQLite:true}},
    outboundService:()=>new Response(null,{status:403}),
    serviceBindings:{ASSETS:req=>{
      const file=new URL(req.url).pathname.slice(1)||'index.html'
      return Object.hasOwn(types,file) ? new Response(readFileSync(here('ui/'+file)),
        {headers:{'Content-Type':types[file]}}):new Response(null,{status:404})
    }}
  }]
}))
let browser,origin,done=0

async function exercise({url,name,scene,video,card},delay){
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,
    isMobile:true,serviceWorkers:'block',acceptDownloads:false})
  try{
    let errors=0
    page.on('pageerror',()=>errors++)
    await page.route('**/*',route=>new URL(route.request().url()).origin===origin?
      route.continue():route.abort())
    await page.addInitScript(()=>{
      const create=AudioContext.prototype.createGain
      AudioContext.prototype.createGain=function(){
        const gain=create.call(this),meter=this.createAnalyser()
        const data=new Float32Array(meter.fftSize)
        gain.connect(meter)
        const timer=setInterval(()=>{
          meter.getFloatTimeDomainData(data)
          if(data.some(x=>Math.abs(x)>.002))window.bell=true
          if(window.bell || this.state==='closed')clearInterval(timer)
        },30)
        return gain
      }
    })
    await page.goto(url)
    await page.locator('#home').waitFor()
    assert.equal(await page.innerText('#home h1'),'A call for '+name)
    for(const [sel,part,digest] of [['#downloadVideo','download.mp4',video],['#downloadCard','card.pdf',card]]){
      assert.equal(await page.locator(sel).evaluate(a=>a.href),url+part)
      const response=await fetch(url+part)
      assert.equal(response.status,200)
      assert.match(response.headers.get('Content-Disposition'),/^attachment/)
      assert.equal(sha(new Uint8Array(await response.arrayBuffer())),digest)
    }
    assert.equal(await page.locator('#movie').evaluate(v=>v.src),url+'video.mp4')
    await page.click('[data-s="'+delay+'"]')
    await page.click('#start')
    if(delay)assert.equal(await page.innerText('#wait p'),'Pass the phone to '+name)
    await page.locator('#ring').waitFor()
    await page.waitForFunction(()=>window.bell===true,null,{timeout:6000})
    await page.click('#answer')
    await page.waitForFunction(()=>{
      const v=document.querySelector('#movie')
      return !v.paused && v.currentTime>.1 && v.videoWidth===704 && v.videoHeight===1232 &&
        Math.abs(v.duration-35)<.1
    })
    // No seek, playback rate override, or synthetic end event.
    await page.locator('#end').waitFor({timeout:65000})
    assert(await page.locator('#movie').evaluate(v=>v.ended && v.played.length===1 &&
      v.played.start(0)<.2 && v.played.end(0)>34.9 && !v.error))
    assert.equal(await page.innerText('#end h1'),'Merry Christmas, '+name+'!')
    await page.click('#gift')
    const letter=page.locator('#letter svg')
    await letter.waitFor()
    const note=await letter.textContent()
    assert(note.includes('Dear '+name+',') && note.includes(phrases[scene]))
    assert.equal(await page.locator('#print').evaluate(a=>a.href),url+'card.pdf')
    await page.click('#closeCard')
    await page.click('#again')
    await page.waitForFunction(()=>{
      const v=document.querySelector('#movie')
      return !v.paused && v.currentTime>.1 && v.currentTime<8
    })
    assert.equal(errors,0)
  }finally{await page.close()}
}

async function pair(i){
  const id=randomBytes(12).toString('base64url')
  const items=[]
  const selected=[all[i],all[i+21]]
  async function api(method,path,body,headers={}){
    const res=await fetch(origin+'/manage/'+id+'/'+path,{method,body,
      headers:{Authorization:'Bearer '+secret,...headers}})
    assert.equal(res.status,204)
  }
  try{
    for(const [slot,[code,[name,scene]]] of selected.entries()){
      const key=name+'-'+scene
      const token=id+randomBytes(20).toString('base64url')
      const item={name,scene,hash:sha(token),url:origin+'/g/'+token+'/'}
      for(const [kind,file] of [['video','video.mp4'],['card','certificate.pdf']]){
        const bytes=readFileSync(here('../.wonderpost/stock/v2/review/'+key+'/'+file))
        item[kind]=sha(bytes)
        assert.equal(item[kind],catalog[key][file])
        await api('PUT','file/'+slot+'/'+kind,bytes,{'X-File-SHA256':item[kind]})
      }
      items.push(item)
      assert.equal((await fetch(item.url+'details')).status,404)
    }
    const data={items:items.map(({url,...item})=>item),expiresAt:new Date(Date.now()+3600_000).toISOString()}
    await api('POST','publish',JSON.stringify(data),{'Content-Type':'application/json'})
    await Promise.all(items.map((item,idx)=>exercise(item,i===0 && !idx?10:0)))
    await api('DELETE','revoke')
    for(const item of items)for(const part of ['details','video.mp4','download.mp4','card.pdf'])
      assert.equal((await fetch(item.url+part)).status,404)
    console.log('PASS',...selected.map(([code])=>code))
    done+=2
  }catch(e){
    console.error('FAILED',...selected.map(([code])=>code),e.name,e.stack?.split('\n').find(l=>l.includes('verify-batch.mjs:'))?.split('verify-batch.mjs:').pop())
    process.exitCode=1
  }
}

try{
  origin=(await mf.ready).origin
  assert.equal(new URL(origin).hostname,'127.0.0.1')
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME})
  let next=0
  async function lane(){
    while(next<21)await pair(next++)
  }
  await Promise.all([lane(),lane()])
  console.log(done+'/42 full mobile-layout calls and paired deliveries, including replays and revocation')
  assert.equal(done,42)
}finally{
  if(browser)await browser.close()
  await mf.dispose()
}
