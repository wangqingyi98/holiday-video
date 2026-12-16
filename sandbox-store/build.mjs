import {readFileSync, writeFileSync, mkdirSync, copyFileSync} from 'node:fs'
import {resolve, join} from 'node:path'
import {createHash} from 'node:crypto'
import {runInNewContext} from 'node:vm'
import {page} from '../sandbox-call/demo.mjs'
const here=file=>new URL(file,import.meta.url)
const read=file=>readFileSync(here(file),'utf8')
const dest=resolve(process.argv[2]||'.wonderpost/store')
const root='../cloudflare-site/public/'
if(/(?:cloudflare-site|releases|sandbox-worker)/i.test(dest)) throw Error('Choose a separate preview directory')
mkdirSync(dest,{recursive:true})
const put=(file,data)=>writeFileSync(join(dest,file),data)
const names=runInNewContext(read(root+'gift/catalog.js')+'\n;giftNames')
const raw=process.argv[3]
const clips=raw?names:['Mia','Avery']
const seconds=raw?10:20
const files=clips.map(name=>{
  const file=name.toLowerCase()+'.mp4'
  const src=raw?resolve(raw,file):here(root+file)
  const data=readFileSync(src)
  if(data.toString('ascii',4,8)!=='ftyp')throw Error('Invalid MP4: '+file)
  return {src,file,digest:createHash('sha256').update(data).digest('hex')}
})
if(new Set(files.map(f=>f.digest)).size!==files.length)throw Error('Duplicate name clips. Check the raw directory.')
const faq=JSON.parse(read('faq.json'))
if(raw)faq[0][1]='Choose one of the seven listed names to hear its recorded 10-second opening for free. The full scene and any custom script are not in this preview. You can also preview the matching letter.'
const title='Personalized Santa Video Call & Printable Letter | Wonderpost'
const description='Try a free recorded Santa call with a sample name. Preview a personalized letter, compare sibling gifts and request a custom pronunciation or message.'
const structured={'@context':'https://schema.org','@type':'FAQPage',name:title,description,inLanguage:'en',
  mainEntity:faq.map(([name,text])=>({'@type':'Question',name,acceptedAnswer:{'@type':'Answer',text}}))}
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
put('index.html',read('store.html').replaceAll('@title',escape(title)).replaceAll('@desc',escape(description))
  .replace('@structured',JSON.stringify(structured))
  .replace('@questions',faq.map(([q,a])=>'<details><summary>'+escape(q)+'</summary><p>'+escape(a)+'</p></details>').join('\n')))
copyFileSync(here(root+'santa.webp'),join(dest,'santa.webp'))
for(const {src,file} of files)copyFileSync(src,join(dest,file))
put('store.css',read('store.css'))
const sources=[root+'gift/catalog.js','../sandbox-call/letter.mjs','../sandbox-call/personalize.mjs','store.js']
put('store.js','const clipNames='+JSON.stringify(clips)+',clipSeconds='+seconds+';\n'+sources.map(file=>read(file).replace(/^import .*$/gm,'').replace(/^export function /gm,'function ')).join('\n'))
for(const name of clips){
  const slug=name.toLowerCase()
  const sample={name,lines:[],closing:''}
  const template=page(sample,slug+'.mp4').replace('id="mail"','id="mail" hidden')
    .replace('id="home" hidden','id="home"')
    .replace('‹ Back to gift','Close sample')
    .replace('Simulated call · No camera or microphone',seconds+'-second '+name+' sample · No live call')
    .replace(/<div id="letter">.*?<\/div>/s,'<div id="letter"></div>')
    .replace('</body>',read('bridge.html')+'</body>')
  put(slug+'.html',template)
}
