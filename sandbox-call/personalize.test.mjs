import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {compose,renderGift} from './personalize.mjs'
import {letter} from './letter.mjs'

const catalog=readFileSync(new URL('../cloudflare-site/public/gift/catalog.js',import.meta.url),'utf8')
const {giftNames,giftMessages}=runInNewContext(catalog+'\n;({giftNames,giftMessages})')
const cues={help:'helping',tidy:'toys',brave:'butterflies',effort:'Try again',eve:'Christmas Eve',turns:'Your turn'}
test('42 distinct default cards and 42 matching quoted notes',()=>{
  const seen=new Set()
  for(const name of giftNames)for(const {id:moment} of giftMessages){
    const order={name,moment,christmasEve:true}
    const svg=renderGift(order)
    assert(svg.includes('Dear '+name+',')&&svg.includes(cues[moment]))
    assert.equal(renderGift({...order,note:'  '}),svg)
    assert.equal(compose(order).lines.length,5)
    seen.add(svg)
    const note='We love you, '+name+'!'
    const custom=compose({...order,note})
    assert(custom.lines.length<=5)
    assert(custom.lines.join(' ').includes('“'+note+'”'))
    assert.equal(custom.closing,compose(order).closing)
  }
  assert.equal(seen.size,42)
})
test('reject unknown inputs, markup, contact data, overflow and unconfirmed Christmas Eve',()=>{
  const order={name:'Emma',moment:'help'}
  for(const invalid of [{moment:'eve'},{moment:'eve',christmasEve:'false'},{name:'Other'},
    {moment:'constructor'},{moment:'unknown'},...['<img>','www.example.com','a@b','123',
    'W'.repeat(50),'A'.repeat(81),null,42].map(note=>({note}))])
    assert.throws(()=>renderGift({...order,...invalid}))
  assert(letter({name:'<x>',lines:['<script>'],closing:'&'}).includes('&lt;script&gt;'))
  assert(compose({...order,note:'Emma set the table for us every evening.'}).lines.length===5)
})
