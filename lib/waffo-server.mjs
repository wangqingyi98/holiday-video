import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {acceptPayment,available} from './waffo-test.mjs';

export function serverFor(db,root,key,checkout) {
 return createServer(async(req,res)=>{
  function send(status,body='',mime='text/plain') {
   res.writeHead(status,{'Content-Type':mime,'Cache-Control':'no-store',
    'Referrer-Policy':'same-origin','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; form-action 'self' https://pancake.waffo.ai https://checkout.waffo.ai"});
   res.end(body);
  }
  try {
   const origin='http://127.0.0.1:'+req.socket.localPort;
   if(req.headers.host!==origin.slice(7)) return send(403);
   if(req.method==='POST' && req.url==='/webhooks/waffo-local') {
    if(key()==='cloud-only')return send(404);
    let size=0;
    const chunks=[];
    for await (const chunk of req) {
     size+=chunk.length;
     if(size>262144) return send(413);
     chunks.push(chunk);
    }
    const status=acceptPayment(db,Buffer.concat(chunks).toString('utf8'),req.headers['x-waffo-signature'],key());
    console.log('Test webhook HTTP',status);
    return send(status);
   }
   const match=req.url.match(/^\/download\/([a-f0-9]{64})\/(video\.mp4|certificate\.pdf)$/);
   if(req.method==='GET' && match) {
    const row=db.prepare('SELECT * FROM delivery WHERE token=? AND ready=1 AND expires>unixepoch()').get(match[1]);
    if(!row) return send(404);
    const file=readFileSync(join(root,'files',row.preview,match[2]));
    if(createHash('sha256').update(file).digest('hex')!==JSON.parse(row.review_hash)[match[2]])return send(404);
    return send(200,file,match[2]==='video.mp4'?'video/mp4':'application/pdf');
   }
   if(req.method==='GET' && ['/checkout','/'].includes(req.url)){
    res.setHeader('Location','/gift/');
    return send(303);
   }
   if(req.method==='POST' && req.url==='/checkout' && req.headers.origin===origin && key()){
    if(req.headers['content-type']?.split(';')[0]!=='application/x-www-form-urlencoded')return send(415);
    let body='';
    for await(const part of req){
     body+=part.toString();
     if(body.length>128)return send(413);
    }
    const fields=new URLSearchParams(body);
    const name=fields.get('name'),moment=fields.get('moment');
    if(fields.size!==2||!available(name,moment))return send(422);
    const location=await checkout(name,moment);
    const url=new URL(location);
    if(url.protocol!=='https:'||!['pancake.waffo.ai','checkout.waffo.ai'].includes(url.host))return send(502);
    res.setHeader('Location',url.href);
    return send(303);
   }
   const site='cloudflare-site/public';
   if(req.method==='GET' && ['/pages.css','/gift/catalog.js','/gift/preview.js'].includes(req.url)){
    return send(200,readFileSync(join(site,req.url)),req.url.endsWith('.css')?'text/css':'text/javascript; charset=utf-8');
   }
   if(req.method==='GET' && req.url==='/gift/'){
    const html=readFileSync(join(site,'gift/index.html'),'utf8')
     .replaceAll('href="/','href="https://trywonderpost.com/')
     .replace('Coming soon','LOCAL TEST ONLY')
     .replace('<!-- start-choice -->','<form action="/checkout" method="post">')
     .replace('<!-- end-choice -->','<p>Fictional choices saved locally. Test cards only. No real payment or email.</p><button class="btn">Open test checkout</button></form>')
     .replace('Preview only. Your choices stay in this browser. Orders are closed.','Live orders are closed.');
    return send(200,html,'text/html; charset=utf-8');
   }
   send(404);
  }catch {send(500);}
 });
}
