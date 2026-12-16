// Compile a sanitized, owner-only Sites checkout from the repository. Run in
// the repo. Pass an initialized Vinext directory, never the production site.
import {copyFileSync,mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {letter} from '../../sandbox-call/letter.mjs'
import {page} from '../../sandbox-call/demo.mjs'
import {demoHashes} from '../assets.mjs'
import {hash} from './service.mjs'
import {documentFor} from './pdf.mjs'

const src=fileURLToPath(new URL('./',import.meta.url))
const repo=resolve(src,'../..')
const dest=resolve(process.argv[2]||'.')
const read=path=>readFileSync(path,'utf8')
const put=(file,data)=>writeFileSync(join(dest,file),data)
const manifest=JSON.parse(read(join(dest,'.openai/hosting.json')))
if(!manifest.project_id||manifest.d1!=='DB'||manifest.static||!existsSync(join(dest,'worker/index.ts'))||
  dest.startsWith(repo)||/cloudflare-site|sandbox-worker/i.test(dest))throw Error('Use a separate D1 Sites project')
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE||'playwright-core')
async function preparePaper(){
  const browser=await chromium.launch({executablePath:process.env.CHROME,headless:true})
  try{
    const p=await browser.newPage({viewport:{width:1080,height:1512}})
    const svg=letter({name:'',lines:[],closing:''}).replace(/<text x="360" y="(?:502|800)".*?<\/text>/g,'')
    await p.setContent('<meta charset="utf-8"><style>body{margin:0}svg{display:block;width:1080px;height:1512px}</style>'+svg)
    const widths=await p.evaluate(async()=>{
      await document.fonts.ready
      const ctx=document.createElement('canvas').getContext('2d')
      const result={}
      for(const f of ['F1','F2']){
        ctx.font=(f==='F2'?'italic ':'')+'1000px "Times New Roman", serif'
        const decode=new TextDecoder('windows-1252')
        result[f]=Array.from({length:256},(_,n)=>Math.round(ctx.measureText(decode.decode(Uint8Array.of(n))).width))
      }
      return result
    })
    const background=(await p.screenshot({type:'jpeg',quality:94})).toString('base64')
    return {widths,background}
  }finally{await browser.close()}
}
const art=await preparePaper()
const template=page({name:'GUESTNAME',lines:[],closing:''},'GIFT_PATHvideo.mp4')
  .replace(/<div id="letter">.*?<\/div>/s,'<div id="letter">LETTER_ART</div>')
  .replace('<button id="read">','<a href="GIFT_PATHletter.pdf" download>Save PDF</a><button id="read">')
  .replace('Sample order · No payment or email sent','20-second name sample · Letter follows your selections')
  .replace('</body>',`<script>new ResizeObserver(()=>{for(const t of document.querySelectorAll('#letter text')){
    const w=t.getComputedTextLength();if(w>590)t.setAttribute('font-size',Math.floor(+t.getAttribute('font-size')*590/w))
  }}).observe(document.getElementById('letter'))</script></body>`)
if(!template.includes('LETTER_ART')||!template.includes('GIFT_PATHvideo.mp4'))throw Error('Check gift template')
const shop=join(dest,'public/shop')
execFileSync(process.execPath,[join(repo,'sandbox-store/build.mjs'),shop])
for(const [name,expected] of Object.entries(demoHashes)){
  if(await hash(readFileSync(join(shop,name.toLowerCase()+'.mp4')))!==expected)throw Error('Unverified demo')
}
for(const folder of ['lib/wonderpost/sandbox-flow/desk','lib/wonderpost/sandbox-call','lib/wonderpost/fulfillment']){
  mkdirSync(join(dest,folder),{recursive:true})
}
for(const rel of ['sandbox-flow/desk/policy.mjs','sandbox-flow/desk/service.mjs','sandbox-flow/desk/http.mjs',
  'sandbox-flow/desk/pdf.mjs','sandbox-call/personalize.mjs','sandbox-call/letter.mjs','fulfillment/v2-manifest.json']){
  copyFileSync(join(repo,rel),join(dest,'lib/wonderpost',rel))
}
put('lib/wonderpost/compiled.json',JSON.stringify({clips:demoHashes,art,template}))
put('public/shop/index.html',read(join(shop,'index.html'))
  .replace('<script defer src="store.js">','<script defer src="flow-client.js"></script><script defer src="store.js">')
  .replace('Private preview','<a href="/">订单后台</a>')
  .replace('Test prices in USD · No payment or email · Please use fictional details.',
    'Owner test · No charges or email. Fictional details only. Use Mia or Avery for full sample delivery.'))
copyFileSync(join(src,'../client.js'),join(shop,'flow-client.js'))
for(const file of ['desk.html','desk.css','desk.js'])copyFileSync(join(src,file),join(dest,'public',file))
put('public/robots.txt','User-agent: *\nDisallow: /\n')
put('public/favicon.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" rx="12" fill="#103a32"/><path d="M24 5q2 17 19 19-17 2-19 19Q22 26 5 24 22 22 24 5" fill="#f1d190"/></svg>')
put('app/layout.tsx',`export const metadata={title:'Wonderpost · 订单工作台',description:'私有测试订单与礼物交付',robots:{index:false,follow:false}}
export default function Layout({children}:{children:React.ReactNode}){return <html lang="zh-CN"><body>{children}</body></html>}`)
put('app/page.tsx',`import {redirect} from 'next/navigation'
export default function Home(){redirect('/desk.html')}`)
const entry=read(join(dest,'worker/index.ts'))
if(!entry.includes("import {handle}")){
  if(!entry.includes('let binding = ctx.props'))throw Error('Verify starter Worker')
  put('worker/index.ts',`import {handle} from '../lib/wonderpost/sandbox-flow/desk/http.mjs'
import compiled from '../lib/wonderpost/compiled.json'
`+entry.replace('let binding = ctx.props',`const path=new URL(request.url).pathname
    if(path==='/ops'||path.startsWith('/gift/')||path.startsWith('/flow/'))return handle(request,env,ctx,compiled)
    let binding = ctx.props`))
}
const proof=documentFor({name:'Mia',lines:['Thank you for helping!'],closing:'Well done, Mia!'},art)
console.log('Compiled the private desk, two verified clips and test letter:',proof.length,'bytes')
