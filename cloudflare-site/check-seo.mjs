// node check-seo.mjs [preview or production origin]
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
const base='https://trywonderpost.com'
const origin=process.argv[2]
async function get(path){
  if(!origin) return readFile(new URL('./public'+path+(path.endsWith('/')?'index.html':''),import.meta.url))
  const response=await fetch(new URL(path,origin))
  assert.equal(response.status,200,path)
  return Buffer.from(await response.arrayBuffer())
}
const paths=['/','/call/','/nice-list-certificate/','/watch/mia/','/watch/avery/','/compare/santa-calls/']
const sitemap=String(await get('/sitemap.xml'))
assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]).sort(),['','/es','/de','/ja'].flatMap(prefix=>paths.map(p=>base+prefix+p)).sort())
const catalog=[...String(await get('/gift/catalog.js')).matchAll(/= (\[.*?\]);/gs)].map(m=>JSON.parse(m[1]))
const cards=new Set()
for(const path of paths){
  const html=String(await get(path))
  const canonical=base+path
  assert(html.includes('rel="canonical" href="'+canonical+'"'),path)
  function meta(key){
    const values=[...html.matchAll(new RegExp('(?:name|property)="'+key+'" content="([^"]+)"','g'))]
    assert.equal(values.length,1,path+' '+key)
    return values[0][1]
  }
  if(path==='/') meta('google-site-verification')
  assert.equal(meta('og:url'),canonical)
  assert.equal(meta('og:locale'),'en_US')
  assert.match(meta('robots'),/^index,follow,/)
  assert.equal((html.match(/<h1[ >]/g)||[]).length,1,path+' H1')
  if(path.startsWith('/watch/')||path==='/call/')assert((html.match(/<h2[ >]/g)||[]).length>=2,path+' sections')
  for(const key of ['title','description','image','image:alt'])assert.equal(meta('og:'+key),meta('twitter:'+key))
  const image=meta('og:image')
  assert(image.startsWith(base+'/share-'))
  cards.add(image)
  const bytes=await get(new URL(image).pathname)
  assert.equal(bytes.readUInt16BE(0),0xffd8)
  const frame=bytes.indexOf(Buffer.from([0xff,0xc0]))
  assert(frame>0)
  assert.equal(bytes.readUInt16BE(frame+5),630)
  assert.equal(bytes.readUInt16BE(frame+7),1200)
  const graph=[...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].flatMap(m=>{
    const obj=JSON.parse(m[1])
    return obj['@graph']||[obj]
  })
  if(path!=='/')for(const item of graph.filter(o=>o['@type']!=='BreadcrumbList')){
    assert.equal(item.publisher['@id'],base+'/#wonderpost')
    assert.equal(item.isPartOf['@id'],base+'/#website')
    if(item['@type']==='VideoObject') assert(item.transcript.includes('Santa') && item.transcript.length>130)
  }
  const types=graph.map(x=>x['@type'])
  if(canonical===base+'/'){
    for(const t of ['Organization','WebSite','WebPage','FAQPage','Product'])assert(types.includes(t),t)
    const site=graph.find(o=>o['@type']==='WebSite')
    const home=graph.find(o=>o['@type']==='WebPage')
    const org=graph.find(o=>o['@type']==='Organization')
    assert.equal(site.name,'Wonderpost')
    assert.equal(site.url,canonical)
    assert.equal(site.publisher['@id'],org['@id'])
    assert.equal(home.isPartOf['@id'],site['@id'])
    assert.equal(home.name,meta('og:title').replaceAll('&amp;','&'))
    assert.equal(home.description,meta('description'))
    assert.match(html,/<h1>Wonderpost\s*<br>.*Santa videos/i)
    assert.deepEqual(graph.filter(o=>o['@type']==='Product').map(o=>o.offers.price),['4.99','7.99'])
    const table=html.split('id="compare"')[1].split('</section>')[0]
    for(const item of [...catalog[0],...catalog[1].map(x=>x.label),'$4.99','$7.99','$9.99'])assert(table.includes(item),item)
    for(const m of html.matchAll(/href="#([^"]+)"/g))assert(html.includes('id="'+m[1]+'"'),m[1])
  }else if(path==='/compare/santa-calls/')assert(types.includes('Article')&&types.includes('BreadcrumbList'))
  else for(const t of path.startsWith('/watch/')?['VideoObject','BreadcrumbList']:['WebApplication',path==='/call/'?'FAQPage':'HowTo'])assert(types.includes(t),t)
  console.log(path,types.join(', '))
}
assert.equal(cards.size,6)
for(const path of ['/llms.txt','/favicon.ico','/icon-48.png','/icon-192.png','/apple-touch-icon.png'])assert((await get(path)).length>0)

if(origin)for(const old of ['/gift','/gift/','/gift/index.html']){
  const r=await fetch(new URL(old+'?utm_source=legacy',origin),{redirect:'manual'})
  assert.equal(r.status,301,old)
  assert.equal(new URL(r.headers.get('location'),origin).href,new URL('/?utm_source=legacy',origin).href,old)
}
