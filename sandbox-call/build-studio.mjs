import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const scripts=['../cloudflare-site/public/gift/catalog.js','letter.mjs','personalize.mjs']
  .map(file=>read(file).replace(/^import .*$/gm,'').replace(/^export function /gm,'function ')).join('\n')
const output=resolve(process.argv[2]||'.wonderpost/letters/index.html')
mkdirSync(dirname(output),{recursive:true})
writeFileSync(output,read('studio.html').replace('/*LOCAL_MODULES*/',()=>scripts),{flag:'wx'})
