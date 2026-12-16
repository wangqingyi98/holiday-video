import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {once} from 'node:events'
import {execFileSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {ledger} from './ledger.mjs'
import {simulator} from './simulator.mjs'
import {localServer} from './server.mjs'
import {printer,stockFor} from './assets.mjs'

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core')
const temp=mkdtempSync(join(tmpdir(),'wonderpost-flow-'))
execFileSync(process.execPath,[fileURLToPath(new URL('../sandbox-store/build.mjs',import.meta.url)),temp],{windowsHide:true})
const output=await printer()
const gateway=simulator()
const book=ledger({...gateway.config,render:output.render,stock:stockFor()})
const server=localServer({book,gateway,root:temp}).listen(0,'127.0.0.1')
await once(server,'listening')
const base='http://127.0.0.1:'+server.address().port
const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true})
try{
 const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
 const errors=[]
 ctx.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))
 ctx.on('request',r=>{if(!r.url().startsWith(base+'/'))errors.push('Non-local request')})
 const wrongOrigin=await fetch(base+'/flow/orders',{method:'POST',headers:{'Content-Type':'application/json',Origin:'https://example.org'},body:'{}'})
 assert.equal(wrongOrigin.status,403)
 const wrongPayment=await fetch(base+'/flow/waffo',{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:'{}'})
 assert.equal(wrongPayment.status,404)
 const p=await ctx.newPage()
 ctx.setDefaultTimeout(8000)
 const click=selector=>p.locator(selector).click()
 const submit=async()=>{
   await click('#review')
   await click('#body > .cta')
 }
 const title=label=>p.getByRole('heading',{name:label,exact:true}).waitFor()
 const snap=async name=>{if(process.env.SHOTS)await p.screenshot({path:join(process.env.SHOTS,'flow-'+name+'.png')})}
 await p.goto(base)
 await click('[data-plan="family"]')
 await click('#review')
 await submit()
 await title('Test checkout')
 const pending=book.list()[0]
 const wrongKey=await fetch(base+'/flow/'+pending.id+'/simulate',{method:'POST',headers:{'Content-Type':'application/json',Origin:base},body:JSON.stringify({key:'different'})})
 assert.equal(wrongKey.status,403)
 assert.equal(book.status(pending.id).state,'pending')
 assert.match(await p.textContent('#body'),/7.99/)
 await click('#simulate')
 await title('Your test inbox')
 await snap('family')
 const links=await p.locator('#body a').evaluateAll(nodes=>nodes.map(n=>n.href))
 assert.equal(links.length,6)
 for(const i of [0,3]){
   const name=i===0?'Mia':'Avery'
   const gift=await ctx.newPage()
   await gift.goto(links[i])
   assert.match(await gift.title(),new RegExp(name))
   await gift.click('#setup')
   await gift.click('[data-s="0"]')
   await gift.click('#start')
   await gift.click('#answer')
   await gift.waitForFunction(()=>document.querySelector('video').currentTime>.2)
   await gift.locator('video').evaluate(v=>{v.currentTime=v.duration-.4})
   await gift.click('#gift')
   await gift.locator('#giftpage').waitFor()
   assert.match(await gift.textContent('#letter'),new RegExp('Dear '+name))
   const pdf=await fetch(links[i+1])
   const data=Buffer.from(await pdf.arrayBuffer())
   assert.equal(data.toString('ascii',0,5),'%PDF-')
   if(process.env.SHOTS)writeFileSync(join(process.env.SHOTS,'flow-'+name+'.pdf'),data)
   const range=await fetch(links[i+2],{headers:{Range:'bytes=1-20'}})
   assert.equal(range.status,206)
   assert.equal((await range.arrayBuffer()).byteLength,20)
   await gift.close()
 }
 await click('#refund')
 await title('Test refund recorded')
 for(const url of links)assert.equal((await fetch(url)).status,404)
 console.log('Family: two calls, letters, PDFs, MP4 ranges, all six routes revoked')
 await click('#close')
 await click('[data-plan="single"]')
 await p.fill('#note','Mia helped with dinner.')
 await submit()
 await click('#simulate')
 await title('Waiting for review')
 assert.equal(await p.locator('#body a').count(),0)
 const held=book.list().find(o=>o.state==='review')
 book.approve(held.id)
 await book.drain()
 await click('#refresh')
 await title('Your test inbox')
 const g=await ctx.newPage()
 await g.goto(await p.locator('#body a').first().getAttribute('href').then(u=>base+u))
 await g.click('#read')
 assert.match(await g.textContent('#letter'),/Mia helped/)
 await g.close()
 await click('#close')
 await p.selectOption('#stock','Emma')
 await submit()
 await click('#simulate')
 await title('Delivery on hold')
 assert.equal(await p.locator('#body a').count(),0)
 await click('#close')
 await click('[data-plan="custom"]')
 await p.fill('#personal','Sophia')
 await p.fill('#script','Thank you for your kindness.')
 await submit()
 await title('Quote request saved')
 assert.equal(await p.locator('#simulate').count(),0)
 assert.equal(gateway.sessions.size,3)
 assert.equal(book.list().length,4)
 assert.deepEqual(errors,[])
 console.log('Personalized note released only after approval; no Emma fallback; custom quote without payment')
}finally{
 await browser.close()
 await output.close()
 server.close()
 book.close()
 rmSync(temp,{recursive:true,force:true})
}
