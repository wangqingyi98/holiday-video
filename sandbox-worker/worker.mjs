import {initShop,shop} from './shop.mjs';
import { DurableObject } from 'cloudflare:workers';
import { verifyWebhook } from '@waffo/pancake-ts';
import { timingSafeEqual, createHash } from 'node:crypto';
import { paymentChange, saveChange, testCheckout } from './checkout.mjs';

export class Inbox extends DurableObject {
  constructor(ctx, env) {
    super(ctx,env);
    this.sql=ctx.storage.sql;
    initShop(this.sql);
    this.sql.exec('CREATE TABLE IF NOT EXISTS receipts (preview TEXT PRIMARY KEY, ord TEXT UNIQUE, payment TEXT UNIQUE, event TEXT UNIQUE, received INTEGER)');
  }
  async fetch(req){
    if(req.method==='POST' && new URL(req.url).pathname.startsWith('/admin/') && !(await this.ctx.storage.getAlarm()))
      await this.ctx.storage.setAlarm(Date.now()+3600000);
    return shop(req,this.sql,this.ctx,testCheckout(this.env));
  }
  async alarm(){
    this.sql.exec('DELETE FROM chunks WHERE id IN (SELECT id FROM gifts WHERE COALESCE(expires,until+604800)<=unixepoch())');
    this.sql.exec('DELETE FROM trials WHERE id IN (SELECT id FROM gifts WHERE COALESCE(expires,until+604800)<=unixepoch())');
    this.sql.exec('DELETE FROM gifts WHERE COALESCE(expires,until+604800)<=unixepoch()');
    if(this.sql.exec('SELECT id FROM gifts LIMIT 1').toArray().length)
      await this.ctx.storage.setAlarm(Date.now()+3600000);
  }
  save(r){
    return saveChange(this.sql,r);
  }
  find(id){
    return this.sql.exec('SELECT * FROM receipts WHERE preview=? AND NOT EXISTS (SELECT 1 FROM reversals WHERE id=preview AND reversals.ord=receipts.ord)',id).toArray()[0]??null;
  }
}

const respond=(status,body=null)=>new Response(body,{status,headers:{'Cache-Control':'no-store','Content-Type':'application/json'}});
export default {
  async fetch(req,env) {
    const path=new URL(req.url).pathname;
    if(req.method==='GET' && path==='/health')return respond(200,'{"mode":"test"}');

    const inbox=()=>env.INBOX.get(env.INBOX.idFromName('test-v1'));
    if(path.startsWith('/admin/')||path==='/receipt'){
      if(req.method!=='POST')return respond(404);
      const hash=createHash('sha256').update(req.headers.get('Authorization')||'').digest();
      if(!env.ACCESS_HASH || !timingSafeEqual(hash,Buffer.from(env.ACCESS_HASH,'hex')))return respond(403);
      if(path.startsWith('/admin/'))return inbox().fetch(req);
      const id=req.headers.get('X-Preview');
      if(!/^[0-9a-f-]{36}$/.test(id))return respond(400);
      const row=await inbox().find(id);
      return row?respond(200,JSON.stringify(row)):respond(404);
    }
    if(/^\/(?:gift|order|buy|confirm|cancel|invite\/[a-f0-9]{32}|d\/[a-f0-9]{64}\/(?:video.mp4|certificate.pdf))$/.test(path))return inbox().fetch(req);
    if(path!=='/waffo'||req.method!=='POST')return respond(404);
    const sig=req.headers.get('X-Waffo-Signature');
    if(!sig || sig.length>2048 || !req.body)return respond(400);
    const chunks=[];
    let size=0;
    for await(const chunk of req.body){
      size+=chunk.length;
      if(size>262144)return respond(413);
      chunks.push(chunk);
    }
    const raw=await new Blob(chunks).text();
    let event;
    try{
      verifyWebhook(raw,sig,{environment:'test'});
      event=JSON.parse(raw);
    }catch{return respond(400)}
    const r=paymentChange(event,env);
    if(!r)return respond(422);
    return respond(await inbox().save(r)?204:409);
  }
};
