import {readFileSync, mkdirSync, writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createServer} from 'node:http'
import {randomUUID} from 'node:crypto'
import {letter} from './letter.mjs'

const assets=new URL('../cloudflare-site/public/',import.meta.url)
const demo=readFileSync(new URL('call/index.html',assets),'utf8')
function between(start,end){
  const a=demo.indexOf(start), b=demo.indexOf(end,a+start.length)
  if(a<0||b<0) throw Error('Check the free call template near '+start)
  return demo.slice(a,b)
}
// Reuse the existing dialler, audio, countdown, player and portrait without copying media to Git.
const style=between('<style>','#samples')
const dialler=between('<section id="wait"','<section id="end"')
const player=between('const $=id=>','const samples=')
const shell=between('<main>','<section id="home"')
const extra=readFileSync(new URL('experience.html',import.meta.url),'utf8')
const samples={
  story:{name:'Mia',file:'mia.mp4',lines:[
    'I heard you read your little sister','a bedtime story. My favorite part?',
    'She got to hear it in your voice.','Even after the book was closed,',
    'she still had that cozy feeling.'],closing:'What a lovely gift, Mia!'},
  snow:{name:'Avery',file:'avery.mp4',lines:[
    'I heard you helped your little brother','build a snowman. The best part',
    'wasn’t the snowman’s smile.','It was getting to make something',
    'together, one snowball at a time.'],closing:'That’s Christmas magic, Avery!'}
}
export function page(sample,src){
  const {name}=sample
  return extra.replace('@style',style).replace('@shell',shell)
    .replace('@dialler',dialler.replace('Avery',name))
    .replace('@player',()=>player).replace('@letter',()=>letter(sample))
    .replaceAll('@name',name).replace('@video',()=>src)
}
const video=sample=>readFileSync(new URL(sample.file,assets))
export function fixtures(){
  return Object.keys(samples).map(key=>({key,id:randomUUID(),paid:true,approved:true,refunded:false,expires:Date.now()+3600000}))
}
export function createDemo(orders){
  return createServer((req,res)=>{
    const send=(status,type,data,headers={})=>{
      res.writeHead(status,{'Content-Type':type,'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer',
        'X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff',...headers})
      res.end(data)
    }
    const html='text/html; charset=utf-8'
    const gone=()=>send(404,html,'This gift is unavailable.')
    if(req.method!=='GET'&&req.method!=='HEAD')return gone()
    if(req.url==='/')return send(200,html,'<meta charset=utf-8><meta name="viewport" content="width=device-width"><h1>Local test inbox</h1>'+
      orders.map(o=>'<p><a href="/gift/'+o.id+'/">Open '+samples[o.key].name+'’s test email</a></p>').join(''))
    const m=req.url.match(/^\/gift\/([a-f0-9-]+)\/(movie.mp4)?$/)
    const order=m&&orders.find(o=>o.id===m[1])
    if(!order||!order.paid||!order.approved||order.refunded||!(order.expires>Date.now()))return gone()
    const sample=samples[order.key]
    if(!m[2])return send(200,html,page(sample,'movie.mp4'))
    const data=video(sample), range=req.headers.range
    const headers={'Accept-Ranges':'bytes','Content-Disposition':'inline'}
    if(!range)return send(200,'video/mp4',data,{...headers,'Content-Length':data.length})
    const parts=range.match(/^bytes=(\d+)-(\d*)$/)
    const start=Number(parts?.[1]),end=Math.min(data.length-1,Number(parts?.[2]||data.length-1))
    if(!parts||start>end)return send(416,'text/plain','',{'Content-Range':'bytes */'+data.length})
    send(206,'video/mp4',data.subarray(start,end+1),{...headers,'Content-Length':end-start+1,
      'Content-Range':'bytes '+start+'-'+end+'/'+data.length})
  })
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  if(process.argv[2]==='--offline'){
    const dir=resolve(process.argv[3]||'local-call-preview')
    mkdirSync(dir,{recursive:true})
    for(const sample of Object.values(samples)){
      writeFileSync(join(dir,sample.name+'.html'),page(sample,'data:video/mp4;base64,'+video(sample).toString('base64')))
    }
  }else createDemo(fixtures()).listen(4178,'127.0.0.1',()=>console.log('Local demo only http://127.0.0.1:4178'))
}
