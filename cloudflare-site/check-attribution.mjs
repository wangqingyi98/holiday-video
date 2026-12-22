import {runInNewContext} from 'node:vm'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {onRequest} from './functions/events.js'
const code=readFileSync('public/funnel.js','utf8')
const origin='https://trywonderpost.com'
const visit=(path,ref='',state=new Map(),privacy=false)=>{
 let events=[]
 const window={},location=new URL(path,origin)
 runInNewContext(code,{window,document:{referrer:ref,querySelectorAll:()=>[]},location,URL,URLSearchParams,
  navigator:{globalPrivacyControl:privacy},sessionStorage:{getItem:k=>state.get(k),setItem:(k,v)=>state.set(k,v),removeItem:k=>state.delete(k)},
  fetch:async(_,options)=>{events.push(options.body)}})
 return [window.wpVisit,events]
}
for(const lang of ['es','de','ja']){
  for(const [route,entry] of Object.entries({'/':'home','/call/':'call','/nice-list-certificate/':'certificate',
                                              '/watch/mia/':'mia','/watch/avery/':'avery','/compare/santa-calls/':'compare'})){
    const p='/'+lang+route, state=new Map()
    assert.equal(visit(p,'https://chatgpt.com/',state)[1][0],'view_'+entry+'|'+entry+'|chatgpt')
    assert.equal(visit('/'+lang+'/',origin+p,state)[1][0],'view_home|'+entry+'|chatgpt')
    assert.equal(visit(p,'https://google.com/',state,true)[1].length,0)
    assert.equal(visit(p,'https://bing.com/')[1][0],'view_'+entry+'|'+entry+'|bing')
  }
}
for(const [domain,k] of Object.entries({'chatgpt.com':'chatgpt','perplexity.ai':'perplexity','claude.ai':'claude','copilot.microsoft.com':'copilot','gemini.google.com':'gemini','google.com':'google','bing.com':'bing','t.co':'x','chatgpt.com.example.org':'other'})){
 const state=new Map()
 assert.equal(visit('/watch/mia/','https://'+domain,state)[1][0],'view_mia|mia|'+k)
 assert.equal(visit('/',origin+'/watch/mia/',state)[1][0],'view_home|mia|'+k)
 assert.equal(visit('/',origin,state,true)[1].length,0)
}
for(const [i,pin] of ['01-nice-list','02-kind-deed','03-christmas-eve','04-free-call','05-santa-letter','06-video-gift'].entries())
 assert.equal(visit('/?utm_source=pinterest&utm_content='+pin)[0].source,'pin'+(i+1))
for(const [ref,source] of Object.entries({
  'https://mail.google.com/mail/u/1/#inbox':'gmail','android-app://com.google.android.gm/':'gmail',
  'android-app://com.google.android.googlequicksearchbox/':'googleapp','https://www.google.co.jp/':'google',
  'https://www.google.com/':'google','https://google.com.evil.example/':'other',
  'https://mail.google.com.example.org/':'other','https://docs.google.com/':'other',
  'https://gemini.google.com/':'gemini','https://search.yahoo.co.jp/':'yahoo','':'direct'
})){
  const state=new Map()
  assert.equal(visit('/call/',ref,state)[0].source,source,ref)
  assert.equal(visit('/',origin+'/call/',state)[0].source,source)
}
assert.equal(visit('/?utm_source=gmail')[0].source,'gmail')
assert.equal(visit('/?utm_source=google','https://mail.google.com')[0].source,'gmail')
assert.equal(visit('/?utm_source=google_app')[0].source,'googleapp')
const post=body=>onRequest({request:new Request(origin+'/events',{method:'POST',headers:{Origin:origin,'Content-Length':String(body.length)},body}),env:{}})
for(const payload of ['paid|home|google','checkout|mia|chatgpt','view_mia|mia|bad','usd_cents|call|pin1'])assert.equal((await post(payload)).status,400)
console.log('Source, six pins, navigation, privacy and forged event rejection OK')
