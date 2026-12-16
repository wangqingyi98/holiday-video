import {initCheckout} from './checkout.mjs';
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
 initCheckout(sql);
 sql.exec('CREATE TABLE IF NOT EXISTS chunks(id TEXT, file TEXT, part INTEGER, bytes BLOB, PRIMARY KEY(id,file,part))');
}
export async function shop(req,sql,ctx,checkout,manifest=hashes){
 const {pathname:path,origin}=new URL(req.url);
 const now=Math.floor(Date.now()/1000);
 const one=(query,...args)=>sql.exec(query,...args).toArray()[0];
 const trial=id=>one('SELECT * FROM trials WHERE id=?',id);
 const paid=id=>{
  const row=one('SELECT * FROM receipts WHERE preview=?',id);
  return row && !one('SELECT 1 FROM reversals WHERE id=? AND ord=?',id,row.ord??'') ? row : null;
 };
 const post=req.method==='POST';
 if(!post&&req.method!=='GET')return reply();
 if(post&&path.startsWith('/admin/')){
  const id=req.headers.get('X-Preview');
  if(!/^[a-f0-9-]{36}$/.test(id))return reply(400);
  if(path==='/admin/invite'){
   // An authenticated local signer handles confirmed trials without a cloud key.
   const {invite}=await req.json();
   if(!/^[a-f0-9]{64}$/.test(invite)||one('SELECT 1 FROM receipts WHERE preview=?',id))return reply(400);
   return ctx.storage.transactionSync(()=>{
    const old=one('SELECT * FROM gifts WHERE id=? OR invite=?',id,invite);
    if(old)return reply(old.id===id && old.invite===invite && trial(id)?204:409);
    sql.exec('INSERT INTO gifts(id,invite,until) VALUES(?,?,?)',id,invite,now+3600);
    sql.exec('INSERT INTO trials(id) VALUES(?)',id);
    return reply(204);
   });
  }
  if(path==='/admin/prepare'){
   const {invite,checkout}=await req.json();
   const u=new URL(checkout);
   if(!/^[a-f0-9]{64}$/.test(invite)||u.protocol!=='https:'||!['pancake.waffo.ai','checkout.waffo.ai'].includes(u.host)||paid(id))return reply(400);
   sql.exec('INSERT OR IGNORE INTO gifts(id,invite,checkout,until) VALUES(?,?,?,?)',id,invite,checkout,now+3600);
   return one('SELECT id FROM gifts WHERE id=? AND invite=?',id,invite)?reply(204):reply(409);
  }
  const g=one('SELECT * FROM gifts WHERE id=?',id);
  if(!g)return reply();
  if(path==='/admin/snapshot'){
   const t=trial(id);
   if(!t || !t.started)return reply(409);
   const r=one('SELECT * FROM receipts WHERE preview=?',id);
   return json({id,name:g.name,moment:g.moment,email:t.recipient,started:t.started,
    released:!!g.ticket,receipt:r||null,refunded:!!r&&!paid(id),needsSigning:!r&&!g.checkout&&now<g.until});
  }
  if(path==='/admin/signing'){
   const t=trial(id);
   if(checkout || !t?.started || t.revoked || !g.name || !t.recipient ||
      now>=g.until || g.ticket || one('SELECT 1 FROM receipts WHERE preview=?',id) ||
      one('SELECT 1 FROM reversals WHERE id=?',id))return reply(409);
   const {url}=await req.json();
   if(g.checkout)return reply(url && url!==g.checkout?409:204);
   if(url===undefined)return json({recipient:t.recipient});
   if(typeof url!=='string'||url.length>4096||!URL.canParse(url))return reply(400);
   const u=new URL(url);
   if(u.protocol!=='https:' || u.username || u.password ||
      !['pancake.waffo.ai','checkout.waffo.ai'].includes(u.host))return reply(400);
   sql.exec('UPDATE gifts SET checkout=? WHERE id=? AND checkout IS NULL',u.href,id);
   return one('SELECT checkout FROM gifts WHERE id=?',id)?.checkout===u.href?reply(204):reply(409);
  }
  if(path==='/admin/status'){
   const verified=!!paid(id);
   const recipient=verified?trial(id)?.recipient:undefined;
   return json({name:g.name,moment:g.moment,paid:verified,expires:g.expires,recipient,
    pendingReview:verified && !g.ticket,revoked:!!trial(id)?.revoked || (!verified && !!one('SELECT 1 FROM receipts WHERE preview=?',id))});
  }
  if(!g.name||!paid(id))return reply(409);
  const expected=manifest[g.name+'-'+g.moment];
  if(path==='/admin/file'){
   const f=req.headers.get('X-File');
   if(!Object.hasOwn(expected,f)||g.ticket)return reply(409);
   const bytes=new Uint8Array(await req.arrayBuffer());
   if(!paid(id))return reply(409);
   const stamp=req.headers.get('X-Letter-SHA256');
   if(stamp!==null){
    // Only the authenticated desk can stage a freshly rendered letter for this exact selection.
    if(!trial(id) || f!=='certificate.pdf' || bytes.length>2000000 ||
       req.headers.get('X-Selection')!==g.name+'-'+g.moment ||
       digest(bytes)!==stamp || new TextDecoder().decode(bytes.slice(0,5))!=='%PDF-')return reply(422);
   }else if(bytes.length>15000000||digest(bytes)!==expected[f])return reply(422);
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
 if(post && ['/buy','/confirm','/cancel'].includes(path)){
  if(req.headers.get('Origin')!==origin || !req.headers.get('Content-Type')?.startsWith('application/x-www-form-urlencoded') ||
      Number(req.headers.get('Content-Length'))>256)return reply(403);
 }
 const current=trial(g.id);
 const orderField=current?'<input type="hidden" name="id" value="'+g.id+'">':'';
 if(current?.revoked || (!paid(g.id) && one('SELECT 1 FROM receipts WHERE preview=?',g.id)))return reply(410);
 if(post && (path==='/confirm'||path==='/cancel')){
  const form=new URLSearchParams(await req.text());
  if(!current || form.get('id')!==g.id || !g.name || paid(g.id))return reply(409);
  const attempt=trial(g.id);
  if(!attempt || attempt.revoked || Math.floor(Date.now()/1000)>=g.until)return reply(409);
  if(path==='/cancel'){
   if(attempt.started)return reply(409);
   sql.exec('UPDATE trials SET revoked=1 WHERE id=?',g.id);
   return page('Test order cancelled','<p>Request a new invitation to start over.</p>');
  }
  if(!checkout){
   sql.exec('UPDATE trials SET started=COALESCE(started,?) WHERE id=?',now,g.id);
   return reply(303,null,{Location:'/order'});
  }
  if(one('SELECT checkout FROM gifts WHERE id=?',g.id)?.checkout)return reply(303,null,{Location:'/order'});
  if(attempt.started && now-attempt.started<30)return reply(409);
  sql.exec('UPDATE trials SET started=? WHERE id=?',now,g.id);
  try{
   const url=await checkout(g.id,attempt.recipient,origin);
   sql.exec('UPDATE gifts SET checkout=? WHERE id=? AND checkout IS NULL AND ticket IS NULL',url,g.id);
   return reply(303,null,{Location:'/order'});
  }catch{
   return reply(503,'Checkout unavailable. Retry this order in 30 seconds.');
  }
 }
 if(post&&path==='/buy'){
  const data=new URLSearchParams(await req.text());
  const name=data.get('name'),moment=data.get('moment');
  if(current && data.get('id')!==g.id)return reply(409);
  if(data.size!==(current?4:2)||!giftNames.includes(name)||!giftMessages.some(x=>x.id===moment)||!Object.hasOwn(hashes,name+'-'+moment))return reply(422);
  if(current){
   const email=data.get('email')?.trim().toLowerCase();
   if(!email || !/^[a-z0-9_+-]{1,48}@example[.]com$/.test(email))return reply(422);
   const existing=one('SELECT * FROM gifts WHERE id=?',g.id);
   const latest=trial(g.id);
   if(!existing || !latest || latest.revoked)return reply(409);
   if(existing.name && (existing.name!==name || existing.moment!==moment || latest.recipient!==email))return reply(409,'Use a new invitation for changed details.');
   sql.exec('UPDATE trials SET recipient=? WHERE id=?',email,g.id);
  }
  sql.exec('UPDATE gifts SET name=?,moment=? WHERE id=? AND name IS NULL',name,moment,g.id);
  return reply(303,null,{Location:'/order'});
 }
 if(post)return reply();
 if(!g.name)return page('Pick a message from Santa',`
 <p>Choose a sample first name and a message. Your gift includes a 35-second prerecorded video and a matching printable PDF greeting card.</p>
 <form action="/buy" method="post">${orderField}<label>First name<select name="name">${giftNames.map(n=>'<option value="'+n+'">'+n+'</option>').join('')}</select></label>
 <label>Santa’s message<select name="moment">${giftMessages.map(m=>'<option value="'+m.id+'">'+m.label+'</option>').join('')}</select></label>
 ${current?'<label>Adult test email (fictional only)<input required type="email" name="email" placeholder="parent@example.com"></label>':''}
 <button class="btn">Review my test order</button></form><small>US$4.99 simulated · One-time purchase · No real payment</small>`);
 const message=giftMessages.find(x=>x.id===g.moment);
 const done=paid(g.id);
 const action=g.ticket?'<p>The Santa video and printable PDF greeting card are ready. Only the store owner receives the test email.</p>':
  done?'<p>Payment confirmed. We’re reviewing your Santa video and printable PDF greeting card.</p>':
  current?.started && !checkout && !g.checkout ? '<p>Preparing your test checkout. Refresh order status shortly.</p>':
  current && !g.checkout ? `<p>${current.recipient}</p><form action="/confirm" method="post">${orderField}<button class="btn">Confirm test checkout</button></form>
  ${current.started?'':`<form action="/cancel" method="post">${orderField}<button>Cancel test order</button></form>`}`:
  '<p>Use the sandbox simulator only. Return here after payment.</p><a class="btn" rel="noopener noreferrer" target="_blank" href="'+g.checkout.replaceAll('&','&amp;').replaceAll('"','&quot;')+'">Test checkout · US$4.99</a>';
 return page(done?(g.ticket?'Your gift is ready':'Thank you!'):'Review your gift',`
 <h2>${g.name} · ${message.label}</h2><aside>“${message.line}”</aside>
 <p>35-second MP4 + printable PDF · US$4.99 once</p>${action}
 <small><a href="/order">Refresh order status</a> · Test delivery goes only to the store owner.</small>`);
}
