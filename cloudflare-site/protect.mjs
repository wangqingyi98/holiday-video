// Run from cloudflare-site. Update the tracked baseline only after editorial review.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const read=file=>readFileSync('public/'+file,'utf8').replaceAll('\r\n','\n')
const plain=s=>s.replace(/<(script|style|svg)\b[^>]*>[\s\S]*?<\/\1>/gi,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim()
const hash=s=>createHash('sha256').update(s).digest('hex')
const paths=[...read('sitemap.xml').matchAll(/<loc>https:\/\/trywonderpost\.com\/([^<]*)<\/loc>/g)].map(m=>m[1])
const snapshot={}
for(const path of paths){
 const html=read(path+'index.html')
 const matches=re=>[...html.matchAll(re)].map(m=>m[1])
 const title=matches(/<title>(.*?)<\/title>/gs)[0]
 const h1=plain(matches(/<h1\b[^>]*>(.*?)<\/h1>/gs)[0])
 const schema=matches(/<script type="application\/ld\+json">(.*?)<\/script>/gs).map(s=>JSON.stringify(JSON.parse(s)))
 const links=[...new Set(matches(/href="(\/[^"]*|#[^"]*)"/g))].sort()
 const faq=matches(/<summary\b[^>]*>(.*?)<\/summary>/gs).map(plain)
 const words=plain(html).split(' ').length
 const desc=matches(/<meta name="description" content="(.*?)"/g)[0]
 assert(title&&desc&&h1&&schema.length&&html.includes('/funnel.js'),path)
 snapshot['/'+path]={title,desc,h1,words,faq,links,schema:hash(schema.join('\n'))}
}
const llms=read('llms.txt'),home=read('index.html'),terms=read('terms/index.html')
for(const page of [llms,plain(home),plain(terms)]){
 const prices=[...new Set(page.match(/\$\d+\.\d\d/g))].filter(x=>x!=='$1.99').sort()
 assert.deepEqual(prices,['$4.99','$7.99','$9.99'])
}
for(const phrase of ['30 days','35-second','Waffo'])assert(home.includes(phrase)&&llms.includes(phrase),phrase)
for(const term of ['full refund','replacement or a refund','statutory rights'])assert(llms.includes(term)&&read('refunds/index.html').includes(term),term)
for(const [,file,id] of llms.matchAll(/\]\(https:\/\/trywonderpost.com\/([^#)]*)(?:#([^)]+))?\)/g)){
 const target=read(file+'index.html')
 if(id)assert(target.includes('id="'+id+'"'),id)
}
const file='protected-pages.json'
if(process.argv.includes('--write-baseline'))writeFileSync(file,JSON.stringify(snapshot,null,2)+'\n')
const before=JSON.parse(readFileSync(file))
for(const [path,old] of Object.entries(before)){
 const now=snapshot[path]
 assert(now,path+' missing')
 for(const key of ['title','desc','h1','schema'])assert.equal(now[key],old[key],path+' '+key)
 for(const key of ['faq','links'])for(const value of old[key])assert(now[key].includes(value),path+' removed '+value)
 assert(now.words>=old.words*.9,path+' lost over 10% of text')
}
console.log('Protected pages, offers, policy and llms links OK')
