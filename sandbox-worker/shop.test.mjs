import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync,existsSync} from 'node:fs';
import {initShop,shop} from './shop.mjs';

test('Gift choice, payment, review, expiry and isolation',async()=>{
 const db=new DatabaseSync(':memory:');
 const sql={exec(q,...args){const rows=db.prepare(q).all(...args.map(a=>a instanceof ArrayBuffer?new Uint8Array(a):a));return {toArray:()=>rows}}};
 initShop(sql);
 sql.exec('CREATE TABLE receipts(preview TEXT)');
 const ctx={storage:{transactionSync:fn=>fn()}};
 const origin='https://example.org';
 const id=randomUUID(),invite='a'.repeat(32),ticket='c'.repeat(64);
 const digest=s=>createHash('sha256').update(s).digest('hex');
 const req=(path,body,headers={})=>shop(new Request(origin+path,{body,method:body===undefined?'GET':'POST',headers}),sql,ctx);
 const admin=(path,body='',headers={})=>req('/admin/'+path,body,{'X-Preview':id,...headers});
 assert.equal((await admin('prepare',JSON.stringify({invite:digest(invite),checkout:'https://pancake.waffo.ai/demo'}))).status,204);
 assert.equal((await req('/gift')).status,404);
 const cookie={Cookie:'__Host-preview='+invite};
 assert.equal((await req('/invite/'+invite)).status,303);
 assert.match(await (await req('/gift',undefined,cookie)).text(),/value="Emma"/);
 const form={...cookie,Origin:origin,'Content-Type':'application/x-www-form-urlencoded'};
 assert.equal((await req('/buy','name=Emma&moment=help',{...form,Origin:'https://other.example'})).status,403);
 assert.equal((await req('/buy','name=invalid&moment=help',form)).status,422);
 for(const name of ['Emma','Mia'])assert.equal((await req('/buy','name='+name+'&moment=help',form)).status,303);
 assert.equal((await (await admin('status')).json()).name,'Emma');
 const approve=()=>admin('approve','',{'X-Ticket-Hash':digest(ticket)});
 assert.equal((await approve()).status,409);
 sql.exec('INSERT INTO receipts VALUES(?)',id);
 assert.equal((await approve()).status,409);
 const link='/d/'+ticket+'/certificate.pdf';
 assert.equal((await req(link)).status,404);
 const dir='.wonderpost/stock/v2/review/Emma-help/';
 if(existsSync(dir)){
  for(const f of ['certificate.pdf','video.mp4'])
    assert.equal((await admin('file',readFileSync(dir+f),{'X-File':f})).status,204);
  const first=await (await approve()).json();
  assert.deepEqual(await (await approve()).json(),first);
  assert.equal((await req(link)).status,200);
  assert.equal((await req(link.replace(ticket,'b'.repeat(64)))).status,404);
  sql.exec('UPDATE gifts SET expires=0');
  assert.equal((await req(link)).status,404);
 }
 db.close();
});
