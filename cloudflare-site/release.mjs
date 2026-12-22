// Run from cloudflare-site. Only --publish deploys, --notify retries a verified live release.
import {execFileSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const host='trywonderpost.com',origin='https://'+host
const read=p=>readFileSync('public/'+p,'utf8').replaceAll('\r\n','\n')
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'})
const run=(...args)=>execFileSync(process.execPath,args,{stdio:'inherit'})
const [mode,from]=process.argv.slice(2)
assert(['--publish','--dry-run','--notify'].includes(mode))
assert(from==='--initial'||/^[0-9a-f]{7,40}$/.test(from),'Supply last deployed commit or --initial')
const pages=[...read('sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]))
assert(pages.every(u=>u.origin===origin&&!u.search&&!u.hash&&u.pathname.endsWith('/')))
const changes=from==='--initial'?null:new Set(git('diff','--relative','--name-only',from,'HEAD','--','public').trim().split('\n'))
const urlList=pages.filter(u=>!changes||changes.has('public'+u.pathname+'index.html')).map(u=>u.href)
const key=read('indexnow.txt').trim(),keyLocation=origin+'/indexnow.txt'
assert(/^[a-f0-9]{32}$/.test(key))
delete process.env.WATCH_ORIGIN
for(const test of ['protect.mjs','check-seo.mjs','check-localized.mjs','check-watch.mjs','check-payments.mjs','check-attribution.mjs','check-journeys.mjs'])run(test)
if(mode!=='--notify'){
 delete process.env.ONLY_READY_VOICES
 delete process.env.UI_CASES
 delete process.env.UI_ORIGIN
 run('check-language-ui.mjs')
}
console.log('IndexNow candidates:',urlList)
if(mode==='--dry-run')process.exit(0)
assert(!git('status','--porcelain','--','.').trim(),'Commit site changes before release')
if(mode==='--publish'){
  assert.equal(git('rev-parse','--abbrev-ref','HEAD').trim(),'main')
  const args=['pages','deploy','public','--project-name','trywonderpost','--branch','main','--commit-hash',git('rev-parse','HEAD').trim(),'--commit-message','Wonderpost verified production release']
  if(process.env.WRANGLER_JS)run(process.env.WRANGLER_JS,...args)
  else execFileSync('wrangler',args,{stdio:'inherit',shell:process.platform==='win32'})
}
const live=async p=>{
 const res=await fetch(origin+'/'+p,{redirect:'error',signal:AbortSignal.timeout(15000)})
 assert.equal(res.status,200,p)
 return (await res.text()).replaceAll('\r\n','\n').trim()
}
for(let i=0;i<10;i++){
 if(await live('llms.txt')===read('llms.txt').trim()&&await live('funnel.js')===read('funnel.js').trim())break
 assert(i<9,'Production not current. Do not submit.')
 await new Promise(r=>setTimeout(r,3000))
}
assert.equal(await live('indexnow.txt'),key)
run('check-seo.mjs',origin)
run('check-localized.mjs',origin)
process.env.WATCH_ORIGIN=origin
run('check-watch.mjs')
if(urlList.length){
 const res=await fetch('https://api.indexnow.org/indexnow',{method:'POST',redirect:'error',
   signal:AbortSignal.timeout(20000),headers:{'Content-Type':'application/json; charset=utf-8'},
   body:JSON.stringify({host,key,keyLocation,urlList})})
 console.log('IndexNow HTTP',res.status,'URLs',urlList.length)
 assert([200,202].includes(res.status),'Notification failed. Retry with --notify, not --publish.')
}
