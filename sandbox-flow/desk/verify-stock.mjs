// Read-only stock rehearsal. Without REVIEW_DIR it tests all 42 gifts using
// synthetic bytes, clearly labelled. No test order goes into an operator DB.
import {readFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {ledger,digest} from '../ledger.mjs'
import {stockFor,printer} from '../assets.mjs'
import {simulator} from '../simulator.mjs'
import manifest from '../../fulfillment/v2-manifest.json' with {type:'json'}
const dir=process.env.REVIEW_DIR,raw=process.env.OPENING_DIR
const combos=Object.keys(manifest)
const names=[...new Set(combos.map(k=>k.split('-')[0]))]
assert.equal(combos.length,42)
assert.equal(names.length,7)
assert.equal(new Set(combos.map(k=>k.split('-')[1])).size,6)
const media=dir?stockFor(dir):k=>{
  const video=Buffer.from('FIXTURE '+k.name+' '+k.moment)
  return {video,hash:digest(video),sample:true}
}
const failures=[]
const check=(ok,key)=>{if(!ok)failures.push(key)}
if(raw){
  const seen=new Set()
  for(const name of names){
    const path=join(raw,name.toLowerCase()+'.mp4')
    if(!existsSync(path)){failures.push(name+' missing opening');continue}
    const b=readFileSync(path)
    check(b.toString('ascii',4,8)==='ftyp',name+' invalid opening')
    check(!seen.has(digest(b)),name+' duplicate opening')
    seen.add(digest(b))
  }
}
if(dir)for(const key of combos)for(const file of ['video.mp4','certificate.pdf']){
  const path=join(dir,key,file)
  if(!existsSync(path)){failures.push(key+' missing '+file);continue}
  const b=readFileSync(path)
  check(digest(b)===manifest[key][file],key+' hash mismatch '+file)
  check(file.endsWith('mp4')?b.toString('ascii',4,8)==='ftyp':b.toString('ascii',0,5)==='%PDF-',key+' invalid '+file)
}
if(failures.length){
  for(const message of failures)console.error(message)
  throw Error('Inventory not ready. Check the listed originals before retesting.')
}
const output=await printer()
const gateway=simulator()
const book=ledger({...gateway.config,render:output.render,stock:media})
const links=new Set(),pdfs=new Set()
try{
  for(const key of combos){
    const [name,moment]=key.split('-')
    const o=book.reserve({key:randomUUID(),plan:'single',items:[{name,moment,christmasEve:moment==='eve',confirmed:true}],email:'test@example.com'})
    const notice=gateway.signed(gateway.event(o))
    book.webhook(...notice)
    book.webhook(...notice)
    await book.processOne(o.id)
    const {state,delivery}=book.status(o.id)
    assert.equal(state,'ready',key)
    const token=delivery.gifts[0].path.split('/')[2]
    const payload=book.download(token)
    assert.equal(payload.item.name,name)
    assert.equal(payload.item.moment,moment)
    assert.equal(payload.pdf.toString('ascii',0,5),'%PDF-')
    if(dir)assert.equal(digest(payload.video),manifest[key]['video.mp4'])
    pdfs.add(digest(payload.pdf))
    links.add(token)
    book.webhook(...gateway.signed(gateway.event(o,true)))
    assert.equal(book.download(token),null)
  }
  assert.equal(links.size,42)
  assert.equal(pdfs.size,42)
  console.log(dir?'LOCAL FILES: 42 original MP4 and 42 original PDFs matched.':'FIXTURES ONLY: no actual stock MP4 or legacy PDF verified.')
  console.log(raw?'7 distinct opening files found.':'Opening files not supplied.')
  console.log('42 orders, 84 test notices, 42 generated PDFs, 42 unique gifts and 42 revocations passed. Listen to the names and inspect the video cuts separately.')
}finally{book.close();await output.close()}
