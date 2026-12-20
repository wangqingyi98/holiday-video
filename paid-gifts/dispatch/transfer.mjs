import {giftHost,Hold,Retry,digest} from './gift.mjs'

// No public URL, storage handle or digest is selected by the customer.
async function deliver(env,path,method,body,headers={}){
  let res
  try{
    res=await env.DELIVERY.fetch(giftHost+path,{
      method,body,redirect:'manual',headers:{Authorization:'Bearer '+env.DELIVERY_KEY,...headers}})
  }catch{throw new Retry('transfer-network')}
  if(res.status===204)return
  if([408,429].includes(res.status)||res.status>=500)throw new Retry('transfer-busy')
  throw new Hold('transfer-conflict')
}

export async function upload(env,gift,codes,record){
  // Check all parts first. Read one file at a time so a family order is memory bounded.
  const parts=[]
  for(const [i,code] of codes.entries()){
    const vault=env.STOCK.get(env.STOCK.idFromName(code))
    for(const kind of ['video','card']){
      const path='https://internal/stock/'+code+'/'+kind
      const expected=gift.manifest.items[i][kind]
      const check=async method=>{
        const r=await vault.fetch(path,{method})
        if(!r.ok || r.headers.get('X-File-SHA256')!==expected)throw new Hold('inventory')
        const size=Number(r.headers.get('Content-Length'))
        if(size<16 || size>(kind==='video'?25:5)*1024*1024 || !Number.isInteger(size))throw new Hold('inventory')
        return r
      }
      await check('HEAD')
      parts.push({i,kind,check,expected})
    }
  }
  for(const {i,kind,check,expected} of parts){
    const bytes=await (await check('GET')).arrayBuffer()
    if(await digest(bytes)!==expected)throw new Hold('inventory')
    await deliver(env,gift.path+'file/'+i+'/'+kind,'PUT',bytes,{'X-File-SHA256':expected})
    record(i,kind,expected)
  }
}

export async function release(env,gift){
  await deliver(env,gift.path+'publish','POST',JSON.stringify(gift.manifest),{'Content-Type':'application/json'})
  for(const [index,link] of gift.links.entries()){
    const res=await env.DELIVERY.fetch(link+'details',{redirect:'manual'})
    if(!res.ok)throw new Retry('link-readback')
    const data=await res.json()
    const item=gift.manifest.items[index]
    if(data.name!==item.name || data.scene!==item.scene || data.lang!==item.lang ||
       JSON.stringify(data.cues)!==JSON.stringify(item.cues) ||
       data.expiresAt!==gift.manifest.expiresAt)throw new Hold('link-mismatch')
    for(const path of ['video.mp4','download.mp4','card.pdf']){
      const r=await env.DELIVERY.fetch(link+path,{method:'HEAD',redirect:'manual'})
      if(!r.ok||!(Number(r.headers.get('Content-Length'))>0)||
        !r.headers.get('Content-Type')?.startsWith(path.endsWith('pdf')?'application/pdf':'video/mp4'))
        throw new Retry('link-readback')
    }
  }
}

export async function revoke(env,gift){
  await deliver(env,gift.path+'revoke','DELETE')
  for(const link of gift.links){
    if((await env.DELIVERY.fetch(link+'details',{redirect:'manual'})).status!==404)
      throw new Retry('withdraw-readback')
  }
}
