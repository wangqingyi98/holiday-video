import {compose,composeCustom} from '../../sandbox-call/personalize.mjs'
import inventory from '../../fulfillment/v2-manifest.json' with {type:'json'}

const requireOk=(ok,message='Invalid request')=>{if(!ok)throw Error(message)}
const codes={single:499,family:799,custom:null}
export const ref=x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{1,128}$/.test(x)
const hasOnly=(obj,keys)=>obj&&Object.keys(obj).every(x=>keys.includes(x))
export function priceOrder(input){
  requireOk(hasOnly(input,['plan','items','email','key']))
  const {plan,items,key}=input
  requireOk(typeof key==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(key))
  requireOk(Object.hasOwn(codes,plan)&&typeof plan==='string'&&Array.isArray(items))
  requireOk(items.length===(plan==='family'?2:1))
  requireOk(typeof input.email==='string'&&/^[a-z0-9_+-]{1,48}@example[.]com$/i.test(input.email))
  const clean=items.map(k=>{
    requireOk(hasOnly(k,['name','moment','christmasEve','note','script','pronunciation','confirmed']))
    const {name,moment,christmasEve=false,note='',script=''}=k
    requireOk(typeof christmasEve==='boolean'&&typeof note==='string'&&typeof script==='string'&&note.length<=80)
    const item={name,moment,christmasEve,note:note.trim(),script:script.trim()}
    if(k.confirmed!==undefined){
      requireOk(typeof k.confirmed==='boolean')
      item.confirmed=k.confirmed
    }
    if(plan==='custom'){
      if(k.pronunciation!==undefined){
        requireOk(typeof k.pronunciation==='string'&&/^[a-zA-ZÀ-ÖØ-öø-ÿ '-]{0,40}$/u.test(k.pronunciation))
        item.pronunciation=k.pronunciation.trim()
      }
      requireOk(script.length<=140&&!/[@<>]|https?:|www\.|\d{3}/i.test(script))
      composeCustom(item)
    }else{
      requireOk(!k.pronunciation&&!script&&Object.hasOwn(inventory,name+'-'+moment))
      compose(item)
    }
    return item
  })
  requireOk(new Set(clean.map(k=>k.name)).size===items.length)
  return {key,plan,items:clean,email:input.email.toLowerCase(),cents:codes[plan]}
}

export const needsReview=items=>items.some(i=>i.note||i.confirmed===false)
export const day=86400000
export const publicSummary=o=>({
  id:o.id,plan:o.plan,state:o.state,cents:o.cents,created:o.created,version:o.version,
  names:o.items.map(k=>k.name),attempts:o.attempts,fault:o.fault||null,
  contact:o.email.slice(0,2)+'…@example.com',review:needsReview(o.items)
})
export function describe(o){
  const mail=o.state==='ready'?o.delivery:null
  return {...publicSummary(o),items:o.items,events:o.events,offer:o.offer,
    expires:mail?.expires,due:o.due,paid:!!o.paid,
    gifts:mail?.gifts,received:mail?.received||null}
}
// A review hold never changes the text that a parent supplied. The buyer must
// request a new quote for a different script. A quote cannot create a payment.
export function decision(o,action,amount){
  if(action==='approve'&&o.state==='review'&&o.paid&&o.plan!=='custom')
    return {state:'queued',approved:true,due:0}
  if(action==='hold'&&o.state==='review')return {state:'held'}
  if(action==='resume'&&o.state==='held')return {state:'review'}
  if(action==='retry'&&o.state==='blocked'&&o.paid&&o.plan!=='custom')
    return {state:'queued',fault:null,attempts:0,due:0}
  if(action==='quote'&&o.state==='quote'&&o.plan==='custom'&&!o.paid&&
    Number.isSafeInteger(amount)&&amount>=999&&amount<=99999)
    return {state:'quoted',offer:amount}
  if(action==='reopen'&&o.state==='quoted'&&!o.paid)return {state:'quote',offer:null}
  throw Error('Invalid decision')
}
export const example=(kind,key)=>{
  const mia={name:'Mia',moment:'help',confirmed:true}
  const avery={name:'Avery',moment:'brave',confirmed:true}
  const cases={
    single:[mia],family:[mia,avery],
    review:[{...mia,note:'Mia read her little sister a bedtime story.'}],
    inventory:[{name:'Emma',moment:'tidy'}],
    quote:[{name:'Sophia',moment:'effort',pronunciation:'so-FEE-uh',script:'I saw how hard you tried. Keep going, Sophia!'}]
  }
  requireOk(typeof kind==='string'&&Object.hasOwn(cases,kind)&&typeof key==='string')
  return {key,email:'parent-'+key.slice(0,8)+'@example.com',items:cases[kind],
    plan:kind==='quote'?'custom':kind==='family'?'family':'single'}
}
