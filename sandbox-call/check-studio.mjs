import {createRequire} from 'node:module'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core')
const out=process.argv[3]
if(out)mkdirSync(out,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROME})
try{
  const page=await browser.newPage({viewport:{width:1150,height:930}})
  page.setDefaultTimeout(3000)
  page.on('pageerror',e=>console.error(e.message))
  await page.goto(pathToFileURL(resolve(process.argv[2])).href)
  const optionValues=selector=>page.locator(selector+' option').evaluateAll(opts=>opts.map(o=>o.value))
  const names=await optionValues('#name'),scenes=await optionValues('#moment')
  assert.equal(names.length*scenes.length,42)
  let count=0
  for(const name of names)for(const moment of scenes){
    await page.selectOption('#name',name)
    await page.selectOption('#moment',moment)
    if(moment==='eve')await page.check('#day')
    assert.equal(await page.inputValue('#note'),'')
    assert(await page.isDisabled('#print'))
    assert((await page.textContent('#art')).includes('Dear '+name+','))
    assert(await page.evaluate(()=>Array.from(document.querySelectorAll('svg text')).every(t=>{
      const b=t.getBBox()
      return b.x>34&&b.x+b.width<686&&b.y+b.height<975
    })))
    await page.check('#approved')
    assert(await page.isEnabled('#print'))
    const pdf=await page.pdf({printBackground:true,preferCSSPageSize:true})
    const bytes=pdf.toString('latin1')
    assert.equal(bytes.match(/\/MediaBox/g).length,1)
    assert(bytes.includes('/MediaBox [0 0 360 504]'))
    if(out)writeFileSync(join(out,name+'-'+moment+'.pdf'),pdf,{flag:'wx'})
    await page.fill('#note','We are so proud of you, '+name+'!')
    assert(await page.isDisabled('#print'))
    assert((await page.textContent('#art')).includes('We are so proud'))
    count++
  }
  await page.selectOption('#name','Emma')
  await page.selectOption('#moment','help')
  await page.fill('#note','Emma set the table for us every evening.')
  await page.check('#approved')
  if(out){
    await page.locator('#art').screenshot({path:join(out,'Emma-example.png')})
    writeFileSync(join(out,'Emma-example.pdf'),await page.pdf({preferCSSPageSize:true,printBackground:true}),{flag:'wx'})
  }
  await page.fill('#note','<script>')
  assert.equal(await page.textContent('#art'),'')
  assert(await page.isDisabled('#save'))
  console.log(count,'single-page 5x7 PDFs and personalized previews checked')
}finally{await browser.close()}
