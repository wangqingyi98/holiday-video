import {readFileSync, writeFileSync, mkdirSync, copyFileSync} from 'node:fs'
import {resolve, join} from 'node:path'
import {page} from '../sandbox-call/demo.mjs'
const here=file=>new URL(file,import.meta.url)
const read=file=>readFileSync(here(file),'utf8')
const dest=resolve(process.argv[2]||'.wonderpost/store')
const root='../cloudflare-site/public/'
if(/(?:cloudflare-site|releases|sandbox-worker)/i.test(dest)) throw Error('Choose a separate preview directory')
mkdirSync(dest,{recursive:true})
const put=(file,data)=>writeFileSync(join(dest,file),data)
const faq=JSON.parse(read('faq.json'))
const title='Personalized Santa video call & printable letter | Wonderpost'
const description='Preview a simulated Santa call, choose a name and a Christmas message, and personalize a printable letter. Try a single gift, two-child set or custom request.'
const structured={'@context':'https://schema.org','@type':'FAQPage',name:title,description,inLanguage:'en',
  mainEntity:faq.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}
put('index.html',read('store.html').replace('@title',title).replace('@desc',description)
  .replace('@structured',JSON.stringify(structured))
  .replace('@questions',faq.map(([q,a])=>'<details><summary>'+q+'</summary><p>'+a+'</p></details>').join('\n')))
for(const file of ['santa.webp','mia.mp4','avery.mp4'])copyFileSync(here(root+file),join(dest,file))
put('store.css',read('store.css'))
const sources=[root+'gift/catalog.js','../sandbox-call/letter.mjs','../sandbox-call/personalize.mjs','store.js']
put('store.js',sources.map(file=>read(file).replace(/^import .*$/gm,'').replace(/^export function /gm,'function ')).join('\n'))
for(const name of ['Mia','Avery']){
  const slug=name.toLowerCase()
  const sample={name,lines:[],closing:''}
  const template=page(sample,slug+'.mp4').replace('id="mail"','id="mail" hidden')
    .replace('id="home" hidden','id="home"')
    .replace('‹ Back to gift','Close sample')
    .replace('Simulated call · No camera or microphone','20-second '+name+' sample · No live call')
    .replace(/<div id="letter">.*?<\/div>/s,'<div id="letter"></div>')
    .replace('</body>',read('bridge.html')+'</body>')
  put(slug+'.html',template)
}
