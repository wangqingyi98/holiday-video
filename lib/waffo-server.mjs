import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {acceptPayment} from './waffo-test.mjs';

export function serverFor(db,root,key,checkout) {
 return createServer(async(req,res)=>{
  function send(status,body='',mime='text/plain') {
   res.writeHead(status,{'Content-Type':mime,'Cache-Control':'no-store',
    'Referrer-Policy':'same-origin','X-Content-Type-Options':'nosniff',
    'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; form-action 'self' https://pancake.waffo.ai https://checkout.waffo.ai"});
   res.end(body);
  }
  try {
   const origin='http://127.0.0.1:'+req.socket.localPort;
   if(req.headers.host!==origin.slice(7)) return send(403);
   if(req.method==='POST' && req.url==='/webhooks/waffo-local') {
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
   if(req.method==='GET' && req.url==='/checkout'){
    res.setHeader('Location','/');
    return send(303);
   }
   if(req.method==='POST' && req.url==='/checkout' && req.headers.origin===origin && key()){
    const location=await checkout();
    const url=new URL(location);
    if(url.protocol!=='https:'||!['pancake.waffo.ai','checkout.waffo.ai'].includes(url.host))return send(502);
    res.setHeader('Location',url.href);
    return send(303);
   }
   if(req.method==='GET' && req.url==='/'){
    return send(200,`<!doctype html><meta charset=utf-8><title>Wonderpost | Sandbox</title>
    <style>body{max-width:32em;margin:12vh auto;background:#fffbf2;color:#103b32;font:18px/1.55 system-ui;padding:24px}button{border:0;background:#103b32;color:white;padding:14px 22px;border-radius:12px;font:inherit}</style>
    <b>Wonderpost · LOCAL TEST ONLY</b><h1>Santa’s gift for Mia</h1>
    <p>Fictional sample · prerecorded MP4 + printable PDF · US$4.99 once.</p>
    <p>Use Waffo test cards only. No real payment. Manual review required. Delivery stays on this computer.</p>
    <form action="/checkout" method="post"><button ${key()?'':'disabled'}>Open test checkout</button></form>`,'text/html; charset=utf-8');
   }
   send(404);
  }catch {send(500);}
 });
}
