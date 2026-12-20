// Same identifiers as deliver.prepare. Only fixed, verified stock is eligible.
import manifest from '../../fulfillment/v2-manifest.json' with {type:'json'}

export const giftHost='https://wonderpost-delivery.reeeevw0722.workers.dev'
import translated from '../stock-v2-languages.json' with {type:'json'}
import bundle from './templates.json' with {type:'json'}
const names=['Mia','Avery','Oliver','Emma','Noah','Olivia','Liam']
const scenes=['help','tidy','brave','effort','eve','turns']
export const catalog=Object.fromEntries(names.flatMap((name,i)=>scenes.map((scene,j)=>{
  const pair=manifest[name+'-'+scene]
  return ['WB-'+(i+1)+(j+1),{name,scene,video:pair['video.mp4'],card:pair['certificate.pdf']}]
})))
for(const [base,original] of Object.entries(catalog)){
  for(const lang of ['es','de','ja']){
    const code=base+'-'+lang.toUpperCase()
    const copy=translated[code],cues=bundle.captions[code]
    if(!copy||copy.name!==original.name||copy.scene!==original.scene||copy.language!==lang||
      !Array.isArray(cues)||!cues.length)throw new Error('Invalid inventory '+code)
    catalog[code]={name:original.name,scene:original.scene,lang,cues,
      video:copy['video.mp4'],card:copy['certificate.pdf']}
  }
}
export const inventorySize=Object.keys(catalog).length
if(inventorySize!==168)throw new Error('Invalid catalog size')
const label='[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?'
const address=new RegExp("^[a-zA-Z0-9!#$%&'*+/=?^_{|}~-]+(?:\\.[a-zA-Z0-9!#$%&'*+/=?^_{|}~-]+)*@(?:"+label+"\\.)+[a-zA-Z]{2,63}$")
const enc=new TextEncoder()
const toBytes=s=>typeof s==='string'?enc.encode(s):s
export async function digest(value){
  const hash=await crypto.subtle.digest('SHA-256',toBytes(value))
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}
export class Hold extends Error{}
export class Retry extends Error{}
export const validAddress=s=>typeof s==='string' && s.length<=254 &&
  s.split('@')[0].length<=64 && !/\s/.test(s) && address.test(s)
export function checked(row){
  if(!row || row.state!=='paid_review' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{5,79}$/.test(row.ord||'') ||
     ![row.event,row.payment].every(s=>typeof s==='string' && /^[a-zA-Z0-9_-]{1,128}$/.test(s)))
    throw new Hold('payment')
  if(typeof row.ref!=='string'||typeof row.codes!=='string')throw new Hold('selection')
  const codes=row.codes.split(',')
  if(!['single','family'].includes(row.plan) || codes.length!==(row.plan==='single'?1:2) ||
    codes.some(k=>!Object.hasOwn(catalog,k)) || new Set(codes.map(k=>k[3])).size!==codes.length ||
    codes.some(k=>catalog[k].lang!==catalog[codes[0]].lang) ||
    row.ref!=='WP-'+codes.map(c=>c.slice(3)).join('-')+'-'+String(row.ref).slice(-32) ||
    !/-[a-f0-9]{32}$/.test(row.ref))throw new Hold('selection')
  if(!validAddress(row.email))throw new Hold('contact')
  return codes
}
export async function locations(secret,order,count){
  const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign'])
  async function part(purpose,bytes){
    const mac=await crypto.subtle.sign('HMAC',key,enc.encode(purpose+':'+order))
    return btoa(String.fromCharCode(...new Uint8Array(mac,0,bytes)))
      .replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
  }
  const id=await part('id',12)
  const tokens=[]
  for(let slot=0;slot<count;slot++)tokens.push(id+await part('gift'+slot,20))
  return {path:'/manage/'+id+'/',tokens,links:tokens.map(t=>giftHost+'/g/'+t+'/')}
}
export async function prepare(secret,order,codes,expiry){
  const {path,tokens,links}=await locations(secret,order,codes.length)
  const items=await Promise.all(codes.map(async(code,slot)=>({...catalog[code],hash:await digest(tokens[slot])})))
  const expiresAt=new Date(expiry*1000).toISOString().replace('.000Z','Z')
  const manifest={items,expiresAt}
  if(enc.encode(JSON.stringify(manifest)).byteLength>4096)throw new Hold('manifest-size')
  return {path,links,manifest}
}
