// Exercise only the viewer's rendering. No live tokens, orders, analytics or messages.
import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core')
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME})
const files=new Map(['index.html','style.css','app.js','santa.webp'].map(f=>[f,readFileSync(new URL('ui/'+f,import.meta.url))]))
const mime={'index.html':'text/html; charset=utf-8','style.css':'text/css','app.js':'text/javascript','santa.webp':'image/webp'}
const issues=[]
const tested=[]
const site='https://fixture.invalid'
try{
 for(const lang of ['en','es','de','ja']){
  const tab=await browser.newPage({viewport:{width:320,height:568},reducedMotion:'reduce',locale:lang})
  tab.on('pageerror',e=>issues.push([lang,e.message]))
  const initial={name:'Mia',scene:'help',expiresAt:'2027-01-20T00:00:00Z'}
  if(lang!=='en')Object.assign(initial,{lang,cues:[]})
  await tab.route('**/*',route=>{
    const url=new URL(route.request().url())
    if(url.origin!==site||route.request().method()!=='GET'){
      issues.push(['unexpected request',url.hostname])
      return route.abort()
    }
    if(url.pathname.endsWith('/details'))return route.fulfill({json:initial})
    if(url.pathname.endsWith('/video.mp4'))return route.fulfill({status:204})
    const file=url.pathname.split('/').pop()||'index.html'
    if(files.has(file))return route.fulfill({body:files.get(file),contentType:mime[file]})
    issues.push(['unexpected file',file])
    return route.abort()
  })
  await tab.goto(site+'/g/local-fixture/#'+lang)
  await tab.locator('#home').waitFor({state:'visible',timeout:5000})
  for(const [width,height] of [[320,568],[844,390]]){
    await tab.setViewportSize({width,height})
    const result=await tab.evaluate(async ({lang,initial})=>{
      const names=['Mia','Avery','Oliver','Emma','Noah','Olivia','Liam']
      const ja=['ミア','エイブリー','オリバー','エマ','ノア','オリビア','リアム']
      const scenarios=['help','tidy','brave','effort','eve','turns']
      const list=names.flatMap((name,i)=>scenarios.map(scene=>[name,scene,lang==='ja'?ja[i]:name]))
      const long=lang==='ja'?'あ'.repeat(24):'W'.repeat(24)
      list.push([long,'custom',long])
      const errors=[], texts=new Set()
      await document.fonts.ready
      for(const [name,scene,shown] of list){
        const check=(v,why)=>{if(!v)errors.push([name,scene,why])}
        renderGift({...initial,name,scene})
        check(document.documentElement.lang===lang,'locale')
        for(const selector of ['#home h1','#wait p','#end h1']){
          check(document.querySelector(selector).textContent.includes(shown),selector)
        }
        for(const area of ['home','wait','end']){
          page(area)
          const el=document.getElementById(area)
          check(el.scrollWidth<=el.clientWidth+1,area+' width')
          const title=el.querySelector(area==='wait'?'p':'h1')
          check(title.getBoundingClientRect().top>=-1,area+' title')
        }
        document.getElementById('gift').click()
        await new Promise(resolve=>setTimeout(resolve,12))
        check(!document.getElementById('giftpage').hidden,'open')
        const letter=document.querySelector('#letter svg')
        const lines=Array.from(letter.querySelectorAll('text'))
        check(lines[1].textContent.includes(shown),'greeting')
        check(letter.getAttribute('aria-label').includes(shown),'spoken name')
        check(lines.length>=7&&!letter.textContent.includes('undefined'),'body')
        texts.add(lines.slice(2).map(el=>el.textContent).join(' '))
        for(const row of lines){
          const r=row.getBBox()
          check(r.x>=34&&r.x+r.width<=686,'inside letter')
        }
      }
      return {errors,count:list.length,stories:texts.size}
    },{lang,initial})
    if(result.errors.length)issues.push([lang,width,result.errors.length,result.errors.slice(0,3)])
    tested.push(result.count)
    assert.equal(result.stories,7)
  }
  await tab.close()
 }
 assert.deepEqual(issues,[])
 assert.equal(tested.reduce((a,b)=>a+b,0),344)
 console.log('PASS: 168 stock letters and 4 custom name limits in portrait and landscape.')
}finally{await browser.close()}