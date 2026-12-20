import bundle from './templates.json' with {type:'json'}
import {Hold,Retry,validAddress,giftHost} from './gift.mjs'

export function message(email,gift,probe){
  const {links,manifest:{items,expiresAt}}=gift
  if(!validAddress(email)||items.length!==links.length||!items.length||items.length>2)throw new Hold('contact')
  const lang=items[0].lang??'en'
  if(!Object.hasOwn(bundle.mail,lang)||items.some(item=>item.lang!==items[0].lang)||
     new Set(links).size!==links.length)throw new Hold('template')
  const templates=bundle.mail[lang]
  const values={expiry:expiresAt.replace('T',lang==='en'?' at ':' ').replace('Z',' UTC')}
  for(let i=0;i<items.length;i++){
    if(!/^[A-Za-z]+$/.test(items[i].name)||!links[i].startsWith(giftHost+'/g/')||
      !/^[A-Za-z0-9_-]{43}\/$/.test(links[i].slice(giftHost.length+3)))throw new Hold('template')
    values['name'+i]=items[i].name
    values['url'+i]=links[i]
  }
  const fill=s=>s.replace(/\{\{(\w+)\}\}/g,(_,key)=>{
    if(!Object.hasOwn(values,key))throw new Hold('template')
    return values[key]
  })
  const {from,subject,text,html}=templates[items.length-1]
  const notice='Test only. No payment was taken.'
  return {from,to:[email],subject:(probe?'[Test] ':'')+subject,
    text:(probe?notice+'\n\n':'')+fill(text),
    html:probe?fill(html).replace(/<body[^>]*>/,'$&<p style="text-align:center">'+notice+'</p>'):fill(html)}
}

export async function send(apiKey,payload,key,transport=fetch){
  // Only this host can receive the delivery body. Never follow a redirect or log a response body.
  let res
  try{
    res=await transport('https://api.resend.com/emails',{
      method:'POST',redirect:'manual',signal:AbortSignal.timeout(15000),
      headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json',
        'User-Agent':'WonderpostDispatch/1.0','Idempotency-Key':key},body:payload})
  }catch{throw new Retry('mail-transport')}
  if(res.status===409){
    const info=await res.json().catch(()=>({}))
    if(info?.name==='concurrent_idempotent_requests')throw new Retry('mail-concurrent')
    throw new Hold('mail-conflict')
  }
  if([408,425,429].includes(res.status)||res.status>=500)throw new Retry('mail-busy')
  if(!res.ok)throw new Hold('mail-refused')
  const result=await res.json().catch(()=>null)
  if(!/^[a-f0-9-]{36}$/i.test(result?.id||''))throw new Retry('mail-receipt')
  return result.id
}

export async function outcome(apiKey,receipt,transport=fetch){
  if(!/^[a-f0-9-]{36}$/i.test(receipt||''))return 'unknown'
  try{
    const res=await transport('https://api.resend.com/emails/'+receipt,{
      redirect:'manual',signal:AbortSignal.timeout(8000),
      headers:{Authorization:'Bearer '+apiKey,'User-Agent':'WonderpostDispatch/1.0'}})
    if(!res.ok)return res.status===401||res.status===403?'unavailable':'unknown'
    const data=await res.json()
    return data?.id===receipt && ['sent','delivered','delivery_delayed','bounced','complained',
      'failed','canceled','suppressed','opened','clicked'].includes(data.last_event)?data.last_event:'unknown'
  }catch{return 'unknown'}
}
