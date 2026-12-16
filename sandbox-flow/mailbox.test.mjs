import test from 'node:test'
import assert from 'node:assert/strict'
import {randomUUID,randomBytes} from 'node:crypto'
import {mkdtempSync,readdirSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {testMailbox} from './test-mailbox.mjs'

function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'wp-mail-'))
 let now=Date.now()
 const options={dir,origin:'https://wonderpost-sandbox-inbox.mock.workers.dev',now:()=>now}
 let m=testMailbox(options)
 const data={id:randomUUID(),ticket:randomBytes(32).toString('hex'),expires:now+86400000,
   email:'parent@example.com',order:'order1'}
 t.after(()=>{m.close();rmSync(dir,{recursive:true,force:true})})
 return {data,get m(){return m},advance:ms=>{now+=ms},restart(){m.close();m=testMailbox(options)},
   previews:()=>readdirSync(dir).filter(f=>f.endsWith('.eml')),
   read:()=>readFileSync(join(dir,data.id+'.eml'),'utf8')}
}

test('Transient failures back off, recover after restart and produce one preview',async t=>{
 const f=fixture(t)
 let calls=0
 const verify=async()=>{if(++calls===1)throw Error('temporary');return true}
 await f.m.preview(f.data,verify)
 assert.equal(f.m.report().retry,1)
 assert.equal(f.previews().length,0)
 f.restart()
 f.advance(29999)
 await f.m.preview(f.data,verify)
 assert.equal(calls,1)
 f.advance(1)
 await Promise.all([f.m.preview(f.data,verify),f.m.preview(f.data,verify)])
 assert.equal(calls,2)
 const original=f.read()
 f.restart()
 await f.m.preview(f.data,verify)
 assert.equal(f.read(),original)
 assert.equal(calls,2)
 assert.deepEqual(f.m.report(),{retry:0,blocked:0,previewed:1})
 await assert.rejects(f.m.preview({...f.data,email:'another@example.com'},verify))
 await assert.rejects(f.m.preview({...f.data,ticket:'0'.repeat(64)},verify))
 f.advance(86400000)
 f.m.prune()
 assert.equal(f.previews().length,0)
})

test('Repeated failures stop after four tries, without producing a preview',async t=>{
 const f=fixture(t)
 let calls=0
 for(const delay of [0,30000,120000,600000,600000]){
   f.advance(delay)
   await f.m.preview(f.data,async()=>{calls++;throw Error('offline')})
 }
 assert.equal(calls,4)
 assert.equal(f.m.report().blocked,1)
 assert.equal(f.previews().length,0)
})

test('A refund during verification invalidates the claim even after restart',async t=>{
 const f=fixture(t)
 let finish
 const pending=f.m.preview(f.data,()=>new Promise(resolve=>{finish=resolve}))
 f.m.cancel(f.data.id)
 finish(true)
 await pending
 f.restart()
 await f.m.preview(f.data,async()=>true)
 assert.equal(f.previews().length,0)
})

test('No preview on a stale check, an expired link, a real recipient or an untrusted URL',async t=>{
 const f=fixture(t)
 await assert.rejects(f.m.preview({...f.data,email:'x@trywonderpost.com'},async()=>true))
 await assert.rejects(f.m.preview({...f.data,email:'x@example.com\r\nBcc: a@example.com'},async()=>true))
 assert.throws(()=>testMailbox({origin:'https://trywonderpost.com'}))
 await f.m.preview(f.data,async()=>false)
 await f.m.preview({...f.data,id:randomUUID()},async()=>{f.advance(86400001);return true})
 assert.equal(f.previews().length,0)
})
