// node check-watch.mjs runs the local browser checks. WATCH_ORIGIN switches to HTTP checks only.
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {readFile, mkdir} from 'node:fs/promises'
import {join, extname} from 'node:path'

const canonical='https://trywonderpost.com'
const samples=[
  {name:'Mia',path:'/watch/mia/',video:'/gift/samples/mia-help.mp4'},
  {name:'Avery',path:'/watch/avery/',video:'/gift/samples/avery-brave.mp4'}
]
const site=new URL('./public/',import.meta.url)
const types={'.vtt':'text/vtt','.html':'text/html; charset=utf-8','.xml':'application/xml','.mp4':'video/mp4','.css':'text/css',
  '.js':'text/javascript','.webp':'image/webp','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.svg':'image/svg+xml'}

async function localServer(req,res){
  try{
    const path=new URL(req.url,'http://localhost').pathname
    const url=new URL('.'+path+(path.endsWith('/')?'index.html':''),site)
    if(!url.href.startsWith(site.href))throw Error('Outside public folder')
    const buf=await readFile(url)
    const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/)
    const start=Number(range?.[1]||0), end=Math.min(Number(range?.[2]||buf.length-1),buf.length-1)
    if(start>end){res.writeHead(416).end();return}
    res.writeHead(range?206:200,{
      'Content-Type':types[extname(url.pathname)]||'application/octet-stream',
      'Content-Length':end-start+1,'Accept-Ranges':'bytes',
      ...(range?{'Content-Range':'bytes '+start+'-'+end+'/'+buf.length}:{})
    }).end(buf.subarray(start,end+1))
  }catch{res.writeHead(404).end()}
}

// The remote mode does not load a browser, execute third-party scripts or play videos.
async function checkHTML(origin){
  async function get(path,method='GET'){
    const url=new URL(path,origin)
    assert.equal(url.origin,origin)
    const r=await fetch(url,{method,redirect:'error',signal:AbortSignal.timeout(15000)})
    assert.equal(r.status,200,path+' HTTP '+r.status)
    return r
  }
  function tags(html,tag){
    return [...html.matchAll(new RegExp('<'+tag+'\\b([^>]*)>','gi'))].map(([,attrs])=>
      Object.fromEntries([...attrs.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)]
        .map(([,k,a,b,c])=>[k.toLowerCase(),a??b??c??''])))
  }
  const links=(html,path)=>tags(html,'a').filter(a=>a.href).map(a=>new URL(a.href,canonical+path).href.split('#')[0])
  const [sitemap,gift]=await Promise.all(['/sitemap.xml','/'].map(async path=>(await get(path)).text()))
  const call=await (await get('/call/')).text()
  assert(sitemap.includes('xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"'))
  const locations=[...sitemap.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)].map(m=>m[1])
  const titles=new Set()
  for(const {name,path,video} of samples){
    const url=canonical+path
    assert(locations.includes(url),path+' missing from sitemap')
    assert(links(gift,'/').includes(url),'/ is missing a link to '+path)
    const html=(await (await get(path)).text()).replace(/<!--[\s\S]*?-->/g,'')
    const markup=html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'')
    const canonicals=tags(markup,'link').filter(l=>l.rel==='canonical')
    assert.deepEqual(canonicals.map(l=>l.href),[url],path+' canonical')
    const title=markup.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim()
    assert(title?.includes(name)&&!titles.has(title),path+' distinct title with sample name')
    titles.add(title)
    assert.equal(tags(markup,'h1').length,1,path+' H1 count')
    assert(links(markup,path).includes(canonical+'/'),path+' missing gift link')
    const players=tags(markup,'video')
    assert.equal(players.length,1,path+' video count')
    const player=players[0]
    assert('controls' in player&&!('hidden' in player)&&player.src,path+' native video controls and src')
    assert.equal(new URL(player.src,url).href,canonical+video,path+' video source')
    const data=[...html.matchAll(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)]
      .flatMap(m=>JSON.parse(m[1])).flatMap(obj=>obj['@graph']||obj)
      .filter(obj=>[obj['@type']].flat().includes('VideoObject'))
    assert.equal(data.length,1,path+' VideoObject count')
    const schema=data[0]
    assert(links(call,'/call/').includes(url),path+' missing link from call setup')
    const item=sitemap.split('<url>').find(x=>x.includes('<loc>'+url+'</loc>')).split('</url>')[0]
    for(const [field,value] of Object.entries({thumbnail_loc:schema.thumbnailUrl[0],content_loc:schema.contentUrl,duration:35,publication_date:schema.uploadDate})){
      assert(item.includes('<video:'+field+'>'+value+'</video:'+field+'>'),path+' video sitemap '+field)
    }
    assert(schema.name?.includes(name)&&schema.description?.trim(),path+' VideoObject name and description')
    assert(Number.isFinite(Date.parse(schema.uploadDate)),path+' uploadDate')
    assert.equal(schema.duration,'PT35S',path+' duration')
    assert(Number.isFinite(Date.parse(schema.uploadDate))&&/T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/.test(schema.uploadDate),
      path+' uploadDate must include the first public release time and time zone')
    assert.equal(schema.contentUrl,canonical+video,path+' contentUrl')
    if(schema.url)assert.equal(schema.url,url,path+' VideoObject URL')
    const thumbnails=[schema.thumbnailUrl].flat()
    assert(player.poster&&thumbnails.includes(new URL(player.poster,url).href),path+' poster must match thumbnailUrl')
    const [track]=tags(markup,'track')
    assert(track?.kind==='captions'&&track.srclang==='en',path+' English captions')
    const vtt=await get(new URL(track.src,url).pathname)
    assert.match(vtt.headers.get('content-type')||'',/^text\/vtt/i)
    assert((await vtt.text()).includes('Hello, '+name+'!'),path+' matching captions')
    const thumb=new URL(player.poster,url)
    assert.equal(thumb.origin,canonical,path+' thumbnail origin')
    const img=await get(thumb.pathname+thumb.search)
    assert(/^image\//.test(img.headers.get('content-type'))&&(await img.arrayBuffer()).byteLength>0,path+' thumbnail')
    assert.match((await get(video,'HEAD')).headers.get('content-type')||'',/^video\/mp4/i,path+' MP4')
    console.log(path,'HTML, linked resources, VideoObject and sitemap OK')
  }
}

async function checkBrowser(origin){
  const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core')
  const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME})
  try{
    const page=await browser.newPage({serviceWorkers:'block'})
    page.setDefaultTimeout(12000)
    await page.route('**/*',async route=>{
      const u=new URL(route.request().url())
      // Never inflate production attribution with browser checks.
      if(['/events','/journey'].includes(u.pathname))return route.fulfill({status:204})
      if(!['GET','HEAD'].includes(route.request().method())||u.pathname.startsWith('/api/'))return route.abort()
      if(u.origin===origin)return route.continue()
      if(u.origin!==canonical)return route.abort()
      // An absolute production asset URL must still use the local fixture.
      const response=await page.request.get(origin+u.pathname+u.search,{headers:route.request().headers()})
      return route.fulfill({response})
    })
    const shots=process.env.QA_DIR
    if(shots)await mkdir(shots,{recursive:true})
    for(const {name,path,video} of samples){
      await page.goto(origin+path)
      const player=page.locator('video')
      await player.evaluate(v=>{v.textTracks[0].mode='hidden'})
      await page.waitForFunction(()=>document.querySelector('video').textTracks[0].cues?.length>=11)
      assert((await player.evaluate(v=>v.textTracks[0].cues[1].text)).includes(name),path+' caption name')
      for(const [width,height] of [[320,568],[390,844],[1366,860]]){
        await page.setViewportSize({width,height})
        assert(await player.isVisible(),path+' hidden video at '+width)
        assert(await page.locator('h1').isVisible(),path+' hidden heading at '+width)
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),path+' overflow at '+width)
        if(shots)await page.screenshot({path:join(shots,'watch'+name+width+'.png')})
      }
      await player.evaluate(v=>{v.muted=true;v.play().catch(()=>{})})
      await page.waitForFunction(src=>{
        const v=document.querySelector('video')
        return v.error||(!v.paused&&v.currentTime>0.2&&v.videoWidth>0&&new URL(v.currentSrc).pathname===src)
      },video)
      const actual=await player.evaluate(v=>({error:v.error?.message,duration:v.duration}))
      assert(!actual.error,path+' '+actual.error)
      assert(Math.abs(actual.duration-35)<0.2,path+' actual video duration')
      console.log(path,'320/390/1366 layouts and local 35-second playback OK')
    }
  }finally{await browser.close()}
}

if(process.env.WATCH_ORIGIN){
  await checkHTML(new URL(process.env.WATCH_ORIGIN).origin)
}else{
  const server=createServer(localServer)
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
  try{
    const origin='http://127.0.0.1:'+server.address().port
    await checkHTML(origin)
    await checkBrowser(origin)
  }finally{server.close();server.closeAllConnections()}
}
