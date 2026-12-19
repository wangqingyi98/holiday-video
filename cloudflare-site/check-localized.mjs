// Public read-only checks. No analytics, checkout requests or customer data.
// From cloudflare-site, node check-localized.mjs [preview/production origin].
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const site='https://trywonderpost.com'
const origin=process.argv[2]
const langs={en:'en_US',es:'es_ES',de:'de_DE',ja:'ja_JP'}
const locale=Object.keys(langs)
const pages=['','call/','nice-list-certificate/','compare/santa-calls/','watch/mia/','watch/avery/']
const info=['terms/','privacy/','refunds/','use/']
const pathOf=(lang,sub)=>(lang==='en'?'/':'/'+lang+'/')+sub
const local=path=>readFile(new URL('./public'+path+(path.endsWith('/')?'index.html':''),import.meta.url))
const decode=s=>s.replaceAll('&quot;','"').replaceAll('&#x27;',"'").replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&')
const text=s=>decode(s.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim())
const all=(s,re)=>[...s.matchAll(re)].map(m=>m[1])
function tags(s,name){
  return [...s.matchAll(new RegExp('<'+name+'\\b[^>]*>', 'gi'))].map(m=>
    Object.fromEntries([...m[0].matchAll(/([\w:-]+)="([^"]*)"/g)].map(a=>[a[1],decode(a[2])])))
}
async function get(path,kind='text'){
  const expected=await local(path)
  if(!origin)return kind==='bytes'?expected:String(expected)
  let r
  for(let attempt=1;attempt<=3;attempt++){
    try{
      r=await fetch(new URL(path,origin),{signal:AbortSignal.timeout(20000),redirect:'manual'})
      if(r.status<500||attempt===3)break
      await r.body?.cancel()
    }catch(e){if(attempt===3)throw e}
  }
  assert.equal(r.status,200,path)
  if(kind==='indexed'&&new URL(origin).origin===site)assert.doesNotMatch(r.headers.get('x-robots-tag')||'',/noindex/i,path)
  const bytes=Buffer.from(await r.arrayBuffer())
  if(kind==='bytes'){
    assert.equal(createHash('sha256').update(bytes).digest('hex'),createHash('sha256').update(expected).digest('hex'),path)
    return bytes
  }
  if(!path.endsWith('/')&&!path.endsWith('.html')){
    assert(String(bytes).replaceAll('\r\n','\n').trim()===String(expected).replaceAll('\r\n','\n').trim(),path+' deployed contents differ')
  }
  return String(bytes)
}
const xml=await get('/sitemap.xml')
const guide=await get('/llms.txt')
const sitemap=all(xml,/<url>([\s\S]*?)<\/url>/g)
assert.equal(sitemap.length,24)
assert.equal(all(xml,/<(video:video)>/g).length,8)
assert((await get('/robots.txt')).includes('Sitemap: '+site+'/sitemap.xml'))
const titles=new Set(),descriptions=new Set(),images=new Set(),videos=new Set()
function alternates(links,sub,url){
  assert.equal(links.length,5,url)
  const a=Object.fromEntries(links.map(k=>[k.hreflang,k.href]))
  for(const lang of [...locale,'x-default']){
    assert.equal(a[lang],site+pathOf(lang==='x-default'?'en':lang,sub),url+' '+lang)
  }
}
async function check(lang,sub){
  const path=pathOf(lang,sub),url=site+path
  const html=await get(path,'indexed')
  assert.equal(tags(html,'html')[0].lang,lang,path)
  const links=tags(html,'link'),metas=tags(html,'meta')
  function meta(key){
    const m=metas.filter(n=>n.name===key||n.property===key)
    assert.equal(m.length,1,path+' '+key)
    return m[0].content
  }
  assert.deepEqual(links.filter(e=>e.rel==='canonical').map(e=>e.href),[url],path)
  alternates(links.filter(e=>e.rel==='alternate'&&e.hreflang),sub,url)
  const nav=all(html,/(<nav\b[^>]*class="wp-langs"[^>]*>[\s\S]*?<\/nav>)/g)
  assert.equal(nav.length,1,path)
  const anchors=tags(nav[0],'a')
  assert.equal(anchors.length,4,path)
  for(const target of locale){
    const a=anchors.find(a=>a.hreflang===target)
    assert(a&&a.lang===target&&a.href===pathOf(target,sub),path+' switch '+target)
    assert.equal(a['aria-current']==='page',target===lang,path)
  }
  assert(!metas.some(m=>m.name==='robots'&&/noindex/i.test(m.content)),path)
  assert(meta('description')?.trim().length>=24,path+' description')
  assert.equal(all(html,/<(h1)\b/g).length,1,path+' H1')
  assert(!/file:\/\/|127\.0\.0\.1|\/inventory\/|\/private-call\/|localGift\(|START\.html|\/\.wonderpost\//i.test(html),path+' local reference')
  if(info.includes(sub))return
  const row=sitemap.find(row=>row.includes('<loc>'+url+'</loc>'))
  assert(row,path+' sitemap')
  alternates(tags(row,'xhtml:link'),sub,url)
  assert(guide.includes(']('+url+')'),path+' llms')
  assert.match(meta('robots'),/^index,follow,/)
  assert.equal(meta('og:url'),url)
  assert.equal(meta('og:locale'),langs[lang])
  assert.equal(all(html,/<title>(.*?)<\/title>/g).length,1)
  const title=text(all(html,/<title>(.*?)<\/title>/g)[0])
  assert(title.length>0&&Array.from(title).length<=70,path+' title length')
  // Share cards may omit a trailing brand when it is drawn in the image.
  const unbrand=s=>s.replace(/ \| Wonderpost$/,'')
  assert.equal(unbrand(meta('og:title')),unbrand(title),path+' share title')
  titles.add(title)
  descriptions.add(meta('description'))
  for(const k of ['title','description','image','image:alt'])assert.equal(meta('og:'+k),meta('twitter:'+k),path+' '+k)
  const image=meta('og:image')
  assert(image.startsWith(site+pathOf(lang,'share-')),path)
  const jpg=await get(new URL(image).pathname,'bytes')
  assert.equal(jpg.readUInt16BE(0),0xffd8,path)
  const frame=jpg.indexOf(Buffer.from([0xff,0xc0]))
  assert(frame>0,path)
  assert.equal(jpg.readUInt16BE(frame+5),630)
  assert.equal(jpg.readUInt16BE(frame+7),1200)
  images.add(image)
  assert(tags(html,'script').some(s=>s.src?.startsWith('/funnel.js')),path)
  const schema=all(html,/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g).flatMap(raw=>{
    const o=JSON.parse(raw)
    return o['@graph']||[o]
  })
  const entries=type=>schema.filter(o=>o['@type']===type)
  const types=sub===''?['Organization','WebSite','WebPage','FAQPage','Product']:
    sub==='call/'?['WebApplication','FAQPage']:sub==='nice-list-certificate/'?['HowTo','WebApplication']:
    sub==='compare/santa-calls/'?['Article','BreadcrumbList']:['VideoObject','BreadcrumbList']
  for(const type of types)assert(entries(type).length,path+' '+type)
  if(lang!=='en'){
    for(const o of schema)if(!['Organization','WebSite','Product','BreadcrumbList'].includes(o['@type'])){
      assert.equal(o.inLanguage,lang,path+' '+o['@type'])
      assert.equal(o.isPartOf?.['@id'],site+'/#website',path)
      assert.equal(o.publisher?.['@id'],site+'/#wonderpost',path)
    }
  }
  if(!sub){
    assert.deepEqual(entries('WebSite')[0].inLanguage,locale)
    // One shared digital-goods policy, with no invented return deadline.
    const refunds=pathOf(lang,'refunds/')
    assert.deepEqual(entries('Organization')[0].hasMerchantReturnPolicy,{
      '@type':'MerchantReturnPolicy',merchantReturnLink:site+refunds
    },path+' merchant return policy')
    assert(tags(html,'a').some(t=>t.href&&new URL(t.href,url).href===site+refunds),path+' visible refund link')
    const products=entries('Product')
    assert.deepEqual(products.map(t=>t.offers.price),['4.99','7.99'])
    for(const p of products){
      assert.equal(p.brand?.name,'Wonderpost')
      assert.equal(p.offers.priceCurrency,'USD')
      assert.equal(p.offers.availability,'https://schema.org/InStock')
      assert(p.offers.url.startsWith(url+'#')&&html.includes('id="'+new URL(p.offers.url).hash.slice(1)+'"'))
      assert(!p.review&&!p.aggregateRating)
    }
    for(const person of ['mia','avery'])assert(tags(html,'a').some(t=>t.href===pathOf(lang,'watch/'+person+'/')),path+' '+person)
  }
  if(sub.startsWith('watch/')){
    const video=entries('VideoObject')[0],player=tags(html,'video'),track=tags(html,'track').find(t=>t.kind==='captions')
    assert.equal(player.length,1,url)
    assert.equal(video.url,url)
    assert.equal(video.duration,'PT35S')
    assert.match(video.uploadDate,/T\d\d:\d\d:\d\d(?:Z|[+-]\d\d:\d\d)$/)
    assert(Number.isFinite(Date.parse(video.uploadDate)))
    const thumbnail=[video.thumbnailUrl].flat()[0]
    assert.equal(new URL(player[0].poster,url).href,thumbnail)
    assert.equal(new URL(player[0].src,url).href,video.contentUrl)
    assert.equal(video.isAccessibleForFree,true)
    assert(video.contentUrl.startsWith(site+pathOf(lang,'gift/samples/')))
    assert(video.transcript.length>100,url)
    assert.equal(track?.srclang,lang)
    const vtt=await get(new URL(track.src,url).pathname)
    assert.match(vtt,/^WEBVTT/)
    assert(all(vtt,/(-->)/g).length>=8,url+' subtitle cues')
    const poster=await get(new URL(thumbnail).pathname,'bytes')
    assert.equal(poster.readUInt16BE(0),0xffd8)
    for(const [key,value] of Object.entries({publication_date:video.uploadDate,content_loc:video.contentUrl,
      thumbnail_loc:thumbnail,title:video.name,description:video.description,duration:'35',requires_subscription:'no'})){
      const tag=row.match(new RegExp('<video:'+key+'>(.*?)</video:'+key+'>'))
      assert.equal(decode(tag?.[1]||''),value,url+' '+key)
    }
    videos.add(video.contentUrl)
  }
}
await Promise.all(locale.map(async lang=>{
  for(const sub of [...pages,...info])await check(lang,sub)
  for(const sub of ['paid/','gift/player.html']){
    const p=pathOf(lang,sub)
    const html=String(await local(p))
    assert.equal(tags(html,'html')[0].lang,lang,p)
    assert(tags(html,'meta').some(t=>t.name==='robots'&&t.content.includes('noindex')),p)
    assert(!xml.includes('<loc>'+site+p+'</loc>'))
  }
}))
for(const set of [titles,descriptions,images])assert.equal(set.size,24)
assert.equal(videos.size,8)
console.log('4 languages · 24 public search pages · 16 policy pages · 8 watch videos · 24 social cards · payment and player noindex OK')
