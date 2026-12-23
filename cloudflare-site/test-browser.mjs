// Small, read-only fixture server for the release tests. No payment or mail bindings.
import {createRequire} from 'node:module'
import {createServer} from 'node:http'
import {resolve,dirname,sep,extname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {stat} from 'node:fs/promises'
import {createReadStream} from 'node:fs'
const require=createRequire(import.meta.url)
export const directory=resolve(dirname(fileURLToPath(import.meta.url)),'public')
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.mp4':'video/mp4','.m4a':'audio/mp4','.jpg':'image/jpeg','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ico':'image/x-icon','.vtt':'text/vtt','.json':'application/json','.txt':'text/plain','.xml':'application/xml'}
export async function serve(){
 const http=createServer(async(req,res)=>{
  try{
   const path=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
   if(!['HEAD','GET'].includes(req.method))throw Error()
   const file=resolve(directory,'.'+path+(path.endsWith('/')?'index.html':path.endsWith('/gift/player')?'.html':''))
   if(!file.startsWith(directory+sep)||!mime[extname(file)])throw Error()
   const stats=await stat(file)
   const size=stats.size
   res.setHeader('Content-Type',path.includes('/gift/audio/')&&extname(file)==='.mp4'?'audio/mp4':mime[extname(file)])
   res.setHeader('Accept-Ranges','bytes')
   const match=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'')
   const start=match?Number(match[1]):0,end=match?.[2]?Math.min(size-1,Number(match[2])):size-1
   if(start>end||start>=size){res.writeHead(416);res.end();return}
   if(match){res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size)}
   res.setHeader('Content-Length',end-start+1)
   if(req.method==='HEAD'){res.end();return}
   const stream=createReadStream(file,{start,end})
   stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res)
  }catch{res.writeHead(404);res.end()}
 })
 await new Promise(done=>http.listen(0,'127.0.0.1',done))
 const local='http://127.0.0.1:'+http.address().port
 return {http,local}
}
export async function setup(){
 const pw=require(process.env.PLAYWRIGHT_MODULE||'playwright-core')
 const {http,local}=await serve()
 let browser
 try{browser=await pw.chromium.launch({executablePath:process.env.CHROME||undefined,headless:true,args:['--disable-gpu','--disable-background-networking','--disable-extensions','--mute-audio']})}
 catch(err){http.close();throw err}
 return {browser,local,close:async()=>{await browser.close();http.close()}}
}
