import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID,randomBytes} from 'node:crypto'
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {testMailbox} from './test-mailbox.mjs'
import {DatabaseSync} from 'node:sqlite'
import {ledger,digest} from './ledger.mjs'
import {linkedDesk} from './linked.mjs'
import {initShop,shop} from '../sandbox-worker/shop.mjs'
import {saveChange} from '../sandbox-worker/checkout.mjs'
import {localServer} from './server.mjs'

test('Linked test desk requires confirmation and review, publishes once and revokes both files',async t=>{
 const id=randomUUID(),ticket=randomBytes(32).toString('hex'),invite=randomBytes(16).toString('hex')
 const db=new DatabaseSync(':memory:')
 const sql={exec(q,...args){const rows=db.prepare(q).all(...args.map(a=>a instanceof ArrayBuffer?new Uint8Array(a):a));return {toArray:()=>rows}}}
 initShop(sql)
 db.exec('CREATE TABLE receipts(preview TEXT PRIMARY KEY,ord TEXT UNIQUE,payment TEXT UNIQUE,event TEXT UNIQUE,received INTEGER)')
 const video=Buffer.from('video'),pdf=Buffer.from('%PDF-dynamic')
 const manifest={'Mia-help':{'video.mp4':digest(video),'certificate.pdf':digest('old')}}
 const origin='https://example.org'
 const request=(path,body,headers={})=>shop(new Request(origin+path,{
   method:body===undefined?'GET':'POST',body,headers:{Origin:origin,Cookie:'__Host-preview='+invite,...headers}
 }),sql,{storage:{transactionSync:fn=>fn()}},null,manifest)
 const call=(key,path,body=null,headers)=>request('/admin/'+path,body,{'X-Preview':key,...headers})
 const book=ledger({linked:true,stock:()=>({video,hash:digest(video)}),render:async()=>pdf})
 t.after(()=>{book.close();db.close()})
 const dir=mkdtempSync(join(tmpdir(),'wp-test-mail-'))
 const mailOrigin='https://wonderpost-sandbox-inbox.mock.workers.dev'
 const mailbox=testMailbox({dir,origin:mailOrigin})
 t.after(()=>{mailbox.close();rmSync(dir,{force:true,recursive:true})})
 const previews=()=>readdirSync(dir).filter(f=>f.endsWith('.eml'))
 let signs=0
 const link=linkedDesk({book,mailbox,entries:new Map([[id,{ticket,label:'mia'}]]),call,sign:async()=>{
   signs++
   assert.equal((await call(id,'signing',JSON.stringify({url:'https://pancake.waffo.ai/test'}))).status,204)
 }})
 assert.equal((await call(id,'invite',JSON.stringify({invite:digest(invite)}))).status,204)
 const email='test@example.com'
 await request('/buy',new URLSearchParams({id,name:'Mia',moment:'help',email}))
 await link.tick()
 assert.equal(signs,0)
 await request('/confirm',new URLSearchParams({id}))
 await Promise.all([link.tick(),link.tick()])
 assert.equal(signs,1)
 assert.equal(book.status(id).state,'pending')
 assert.throws(()=>book.approve(id))
 const change={preview:id,order:'order1',payment:'p1',event:'e1',email}
 assert.equal(saveChange(sql,{...change,email:'other@example.com'}),false)
 assert.equal(saveChange(sql,change),true)
 await link.tick()
 assert.equal(book.status(id).state,'review')
 assert.equal(previews().length,0)
 assert.equal((await call(id,'file',pdf,{'X-File':'certificate.pdf','X-Selection':'Avery-help','X-Letter-SHA256':digest(pdf)})).status,422)
 const server=localServer({book,link,deskCode:ticket})
 await new Promise(ok=>server.listen(0,'127.0.0.1',ok))
 t.after(()=>server.close())
 const base='http://127.0.0.1:'+server.address().port
 let cookie=''
 const post=(action,path='/ops')=>fetch(base+path,{method:'POST',headers:{Origin:base,Cookie:cookie,'Content-Type':'application/json'},
   body:JSON.stringify({action,id,version:book.detail(id).version,code:ticket})})
 cookie=(await post('login')).headers.get('set-cookie').split(';')[0]
 assert.equal((await post('refund')).status,403)
 assert.equal((await post('example')).status,403)
 assert.equal((await post('simulate','/flow/orders')).status,404)
 assert.equal((await post('approve')).status,200)
 await link.tick()
 assert.equal(link.report().published,1)
 assert.equal(link.report().mail.previewed,1)
 assert.deepEqual(previews(),[id+'.eml'])
 const eml=readFileSync(join(dir,id+'.eml'),'utf8')
 assert.ok(eml.includes('To: '+email+'\r\n'))
 for(const file of ['video.mp4','certificate.pdf'])assert.ok(eml.includes(mailOrigin+'/d/'+ticket+'/'+file))
 assert.ok(!eml.includes('Mia')&&!eml.includes('127.0.0.1'))
 const download=f=>request('/d/'+ticket+'/'+f)
 assert.equal(await (await download('certificate.pdf')).text(),pdf.toString())
 assert.equal(await (await download('video.mp4')).text(),video.toString())
 const path=book.status(id).delivery.gifts[0].path
 assert.equal((await fetch(base+path+'letter.pdf')).status,200)
 saveChange(sql,{...change,refund:true})
 assert.equal((await fetch(base+path+'letter.pdf')).status,404)
 assert.equal((await download('video.mp4')).status,404)
 assert.equal((await download('certificate.pdf')).status,404)
 assert.equal(book.status(id).state,'refunded')
 assert.equal(previews().length,0)
 assert.equal(link.report().mail.previewed,0)
 assert.equal(book.status(id).delivery,null)
})
