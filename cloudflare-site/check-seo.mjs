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
const paths=['/','/call/','/nice-list-certificate/','/watch/mia/','/watch/avery/']
const sitemap=String(await get('/sitemap.xml'))
assert.deepEqual([...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>m[1]).sort(),paths.map(p=>base+p).sort())
const catalog=[...String(await get('/gift/catalog.js')).matchAll(/= (\[.*?\]);/gs)].map(m=>JSON.parse(m[1]))
const cards=new Set()
for(const path of [...paths,'/gift/']){
  const html=String(await get(path))
  const canonical=base+(path==='/gift/'?'/':path)
  assert(html.includes('rel="canonical" href="'+canonical+'"'),path)
  function meta(key){
    const values=[...html.matchAll(new RegExp('(?:name|property)="'+key+'" content="([^"]+)"','g'))]
    assert.equal(values.length,1,path+' '+key)
    return values[0][1]
  }
  if(path==='/') meta('google-site-verification')
  assert.equal(meta('og:url'),canonical)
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
  const types=graph.map(x=>x['@type'])
  if(canonical===base+'/'){
    for(const t of ['Organization','FAQPage','Product'])assert(types.includes(t),t)
    assert.deepEqual(graph.filter(o=>o['@type']==='Product').map(o=>o.offers.price),['4.99','7.99'])
    const table=html.split('id="compare"')[1].split('</section>')[0]
    for(const item of [...catalog[0],...catalog[1].map(x=>x.label),'$4.99','$7.99','$9.99'])assert(table.includes(item),item)
    for(const m of html.matchAll(/href="#([^"]+)"/g))assert(html.includes('id="'+m[1]+'"'),m[1])
  }else for(const t of path.startsWith('/watch/')?['VideoObject','BreadcrumbList']:['WebApplication',path==='/call/'?'FAQPage':'HowTo'])assert(types.includes(t),t)
  console.log(path,types.join(', '))
}
assert.equal(cards.size,5)
for(const path of ['/llms.txt','/favicon.ico','/icon-48.png','/icon-192.png','/apple-touch-icon.png'])assert((await get(path)).length>0)
