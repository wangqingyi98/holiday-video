import {createHash} from 'node:crypto';
import {giftNames,giftMessages,css} from './catalog.generated.mjs';
import hashes from '../fulfillment/v2-manifest.json' with {type:'json'};

const digest=b=>createHash('sha256').update(b).digest('hex');
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'same-origin','X-Content-Type-Options':'nosniff',
 'Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'self' https://pancake.waffo.ai https://checkout.waffo.ai"};
const reply=(status=404,body=null,extra={})=>new Response(body,{status,headers:{...headers,...extra}});
const json=obj=>reply(200,JSON.stringify(obj),{'Content-Type':'application/json'});
const page=(title,body)=>reply(200,`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title} | Wonderpost</title><style>${css}
select,button{font:inherit;cursor:pointer}select{width:100%;border-radius:12px;padding:11px;background:white;color:inherit;border:1px solid #ac9f89;margin:5px 0 20px}button{border:none}main{padding:36px 0}label{font-weight:600}small{display:block;margin:14px 0}header div{justify-content:space-between}</style>
<header><div><strong>✦ Wonderpost</strong><span>TEST ONLY · No real charge</span></div></header>
<main><b>Santa’s video gift</b><h1>${title}</h1>${body}</main>
<footer>Fictional samples only · AI-generated video · No live call</footer></html>`,{'Content-Type':'text/html; charset=utf-8'});
export function initShop(sql){
 sql.exec('CREATE TABLE IF NOT EXISTS gifts(id TEXT PRIMARY KEY, invite TEXT UNIQUE, checkout TEXT, until INTEGER, name TEXT, moment TEXT, ticket TEXT UNIQUE, expires INTEGER)');
 sql.exec('CREATE TABLE IF NOT EXISTS chunks(id TEXT, file TEXT, part INTEGER, bytes BLOB, PRIMARY KEY(id,file,part))');
}
export async function shop(req,sql,ctx){
 const {pathname:path,origin}=new URL(req.url);
 const now=Math.floor(Date.now()/1000);
 const one=(query,...args)=>sql.exec(query,...args).toArray()[0];
 const paid=id=>one('SELECT * FROM receipts WHERE preview=?',id);
 const post=req.method==='POST';
 if(!post&&req.method!=='GET')return reply();
 if(post&&path.startsWith('/admin/')){
  const id=req.headers.get('X-Preview');
  if(!/^[a-f0-9-]{36}$/.test(id))return reply(400);
  if(path==='/admin/prepare'){
   const {invite,checkout}=await req.json();
   const u=new URL(checkout);
   if(!/^[a-f0-9]{64}$/.test(invite)||u.protocol!=='https:'||!['pancake.waffo.ai','checkout.waffo.ai'].includes(u.host)||paid(id))return reply(400);
   sql.exec('INSERT OR IGNORE INTO gifts(id,invite,checkout,until) VALUES(?,?,?,?)',id,invite,checkout,now+3600);
   return one('SELECT id FROM gifts WHERE id=? AND invite=?',id,invite)?reply(204):reply(409);
  }
  const g=one('SELECT * FROM gifts WHERE id=?',id);
  if(!g)return reply();
  if(path==='/admin/status')return json({name:g.name,moment:g.moment,paid:!!paid(id),expires:g.expires});
  if(!g.name||!paid(id))return reply(409);
  const expected=hashes[g.name+'-'+g.moment];
  if(path==='/admin/file'){
   const f=req.headers.get('X-File');
   if(!Object.hasOwn(expected,f)||g.ticket)return reply(409);
   const bytes=new Uint8Array(await req.arrayBuffer());
   if(bytes.length>15000000||digest(bytes)!==expected[f])return reply(422);
   ctx.storage.transactionSync(()=>{
    if(one('SELECT ticket FROM gifts WHERE id=?',id)?.ticket)throw Error('Already released');
    sql.exec('DELETE FROM chunks WHERE id=? AND file=?',id,f);
    for(let i=0;i<bytes.length;i+=1000000)
     sql.exec('INSERT INTO chunks VALUES(?,?,?,?)',id,f,i,bytes.slice(i,i+1000000).buffer);
   });
   return reply(204);
  }
  if(path==='/admin/approve'){
   const ticket=req.headers.get('X-Ticket-Hash');
   if(!/^[a-f0-9]{64}$/.test(ticket))return reply(400);
   if(g.ticket)return g.ticket===ticket?json({expires:g.expires}):reply(409);
   if(one('SELECT count(distinct file) n FROM chunks WHERE id=?',id).n!==2)return reply(409);
   sql.exec('UPDATE gifts SET ticket=?,expires=?,checkout=NULL WHERE id=?',ticket,now+604800,id);
   return json({expires:now+604800});
  }
  return reply();
 }
 if(!post&&path.startsWith('/d/')){
  const [,,ticket,file]=path.split('/');
  const gift=one('SELECT * FROM gifts WHERE ticket=? AND expires>?',digest(ticket),now);
  if(!gift||!paid(gift.id))return reply();
  const rows=sql.exec('SELECT bytes FROM chunks WHERE id=? AND file=? ORDER BY part',gift.id,file).toArray();
  if(!rows.length)return reply();
  const mime=file==='video.mp4'?'video/mp4':'application/pdf';
  return reply(200,new Blob(rows.map(r=>r.bytes)),{'Content-Type':mime,'Content-Disposition':'attachment; filename="Wonderpost-'+file+'"'});
 }
 if(!post&&path.startsWith('/invite/')){
  const code=path.slice(8);
  if(!one('SELECT id FROM gifts WHERE invite=? AND until>?',digest(code),now))return reply();
  return reply(303,null,{'Location':'/gift','Set-Cookie':'__Host-preview='+code+'; Max-Age=3600; HttpOnly; Secure; SameSite=Lax; Path=/'});
 }
 const code=req.headers.get('Cookie')?.match(/(?:^|; )__Host-preview=([a-f0-9]{32})(?:;|$)/)?.[1];
 if(!code)return reply();
 let g=one('SELECT * FROM gifts WHERE invite=? AND until>?',digest(code),now);
 if(!g)return reply();
 if(post&&path==='/buy'){
  if(req.headers.get('Origin')!==origin || !req.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded') || Number(req.headers.get('Content-Length'))>256)return reply(403);
  const data=new URLSearchParams(await req.text());
  const name=data.get('name'),moment=data.get('moment');
  if(data.size!==2||!giftNames.includes(name)||!giftMessages.some(x=>x.id===moment)||!Object.hasOwn(hashes,name+'-'+moment))return reply(422);
  sql.exec('UPDATE gifts SET name=?,moment=? WHERE id=? AND name IS NULL',name,moment,g.id);
  return reply(303,null,{Location:'/order'});
 }
 if(post)return reply();
 if(!g.name)return page('Pick a message from Santa',`
 <p>Choose a sample first name and a message. Your gift includes a 35-second prerecorded video and a matching printable PDF greeting card.</p>
 <form action="/buy" method="post"><label>First name<select name="name">${giftNames.map(n=>'<option value="'+n+'">'+n+'</option>').join('')}</select></label>
 <label>Santa’s message<select name="moment">${giftMessages.map(m=>'<option value="'+m.id+'">'+m.label+'</option>').join('')}</select></label>
 <button class="btn">Review my test order</button></form><small>US$4.99 simulated · One-time purchase · No real payment</small>`);
 const message=giftMessages.find(x=>x.id===g.moment);
 const done=paid(g.id);
 const action=g.ticket?'<p>The Santa video and printable PDF greeting card are ready. Only the store owner receives the test email.</p>':
  done?'<p>Payment confirmed. We’re reviewing your Santa video and printable PDF greeting card.</p>':
  '<p>Use the sandbox simulator only. Return here after payment.</p><a class="btn" rel="noopener noreferrer" target="_blank" href="'+g.checkout.replaceAll('&','&amp;').replaceAll('"','&quot;')+'">Test checkout · US$4.99</a>';
 return page(done?(g.ticket?'Your gift is ready':'Thank you!'):'Review your gift',`
 <h2>${g.name} · ${message.label}</h2><aside>“${message.line}”</aside>
 <p>35-second MP4 + printable PDF · US$4.99 once</p>${action}
 <small><a href="/order">Refresh order status</a> · Test delivery goes only to the store owner.</small>`);
}
