// Local only. Validate every supported selection before transferring any files.
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {catalog,checked,prepare,digest,Hold} from './gift.mjs'
import {message} from './mail.mjs'

const token=randomBytes(32).toString('base64url')
const address='fixture@example.org'
const expiry=Date.parse('2030-01-08T08:09:10Z')/1000
let singles=0,families=0,disallowed=0,maxBytes=0
const subjects=new Set()
function order(codes) {
  return {ord:'CatalogFixture123',payment:'signed',event:'fixture',email:address,state:'paid_review',
    codes:codes.join(','),plan:codes.length===1?'single':'family',
    ref:'WP-'+codes.map(v=>v.slice(3)).join('-')+'-'+'1'.repeat(32)}
}
async function check(codes) {
  const r=order(codes)
  assert.deepEqual(checked(r),codes)
  const gift=await prepare(token,r.ord,codes,expiry)
  const size=Buffer.byteLength(JSON.stringify(gift.manifest))
  maxBytes=Math.max(size,maxBytes)
  assert(size<=4096)
  const mail=message(address,gift,false)
  subjects.add(mail.subject)
  assert.deepEqual(mail.to,[address])
  assert(!mail.subject.includes('[Test]'))
  for(const body of [mail.text,mail.html]){
    assert(!/\{\{|\}\}|qa\.example|Test only|Slot[A-B]/.test(body))
    assert(body.includes('2030-01-08')&&body.includes('08:09:10 UTC'))
    let last=-1
    for(const [slot,code] of codes.entries()){
      const i=body.indexOf(gift.links[slot])
      assert(i>last)
      last=i
      assert(body.includes(catalog[code].name))
    }
  }
  for(const [slot,code] of codes.entries()){
    const {hash,...data}=gift.manifest.items[slot]
    assert.deepEqual(data,catalog[code])
    assert.equal(hash,await digest(new URL(gift.links[slot]).pathname.split('/')[2]))
    assert.equal(data.lang||'en',(code.split('-')[2]||'EN').toLowerCase())
  }
}
for(const a of Object.keys(catalog)){
  await check([a]);singles++
  for(const b of Object.keys(catalog)){
    if(a.slice(5)!==b.slice(5)||a[3]===b[3]){
      assert.throws(()=>checked(order([a,b])),Hold);disallowed++
    }else{await check([a,b]);families++}
  }
}
assert.deepEqual([singles,families,disallowed],[168,6048,22176])
assert(subjects.size>=4)
console.log({singles,families,disallowed,maxBytes,mailSubjects:subjects.size})
