// Test the local UI with unavailable browser features, without access to a buyer's links.
import { createRequire } from 'node:module'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE)
const browser = await chromium.launch({headless:true, executablePath:process.env.CHROME})
try {
  const page = await browser.newPage({viewport:{width:360,height:720}, isMobile:true, hasTouch:true})
  const url = 'https://example.invalid/g/' + 'X'.repeat(43) + '/'
  const read = name => readFileSync(new URL('ui/'+name, import.meta.url),'utf-8')
  const css = read('style.css').replaceAll('dvh','unsupportedvh')
  let state='valid'
  await page.route('**/*', async route=>{
    const u=route.request().url()
    if(u===url)return route.fulfill({contentType:'text/html',body:read('index.html')})
    if(u===url+'details'){
      if(state==='network')return route.abort()
      if(state==='expired')return route.fulfill({status:404,body:''})
      return route.fulfill({json:{name:'Mia',scene:'help',expiresAt:'2030-01-01T00:00:00Z'}})
    }
    if(u.endsWith('/style.css'))return route.fulfill({contentType:'text/css',body:css})
    if(u.endsWith('/app.js'))return state==='no-script'?route.abort():route.fulfill({contentType:'text/javascript',body:read('app.js')})
    return route.abort()
  })
  await page.addInitScript(()=>{
    Object.hasOwn=undefined
    String.prototype.replaceAll=undefined
    window.AbortController=undefined
    window.matchMedia=undefined
  })
  page.setDefaultTimeout(5500)
  await page.goto(url)
  await page.locator('#start').waitFor()
  assert.equal(await page.innerText('#home h1'),'A call for Mia')
  assert((await page.locator('main').boundingBox()).height>=600)
  await page.click('[data-s="0"]')
  await page.click('#start')
  await page.locator('#answer').waitFor()
  state='network'
  await page.reload()
  await page.locator('#retry').waitFor()
  state='valid'
  await page.click('#retry')
  await page.locator('#start').waitFor()
  state='expired'
  await page.reload()
  await page.locator('#unavailable').waitFor()
  assert(await page.locator('#retry').isHidden())
  state='no-script'
  await page.reload()
  assert.equal(await page.locator('#loading a').getAttribute('href'),'./')
  console.log('Legacy viewport and API fallbacks, ringing, retry, expired and missing script passed.')
} finally {
  await browser.close()
}
