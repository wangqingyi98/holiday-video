import {digest} from './ledger.mjs'

// Only explicit, local rehearsal labels can be signed. The Worker validates signed events.
export function linkedDesk({book,entries,call,sign,mailbox}){
  const locks=new Map(),results=new Map(),attempts=new Map()
  let lastSync=null
  const assert=ok=>{if(!ok)throw Error('Sandbox state mismatch')}
  async function published(remote,state,entry,approval){
    if(!mailbox)return 'published'
    const {id,email,receipt}=remote
    const expires=state.delivery.expires
    assert(book.get(id).approved===1 && receipt && (remote.released||approval))
    let result='published'
    await mailbox.preview({id,email,ticket:entry.ticket,order:receipt.ord,expires},async()=>{
      // Replaying approve for a released order checks its ticket hash without extending expiry.
      const proof=approval??await call(id,'approve',null,{'X-Ticket-Hash':digest(entry.ticket)})
      assert(proof.status===200)
      const {expires:until}=await proof.json()
      assert(Number.isSafeInteger(until))
      const response=await call(id,'snapshot')
      assert(response.status===200)
      const latest=await response.json()
      assert(latest.id===id)
      const fresh=book.reconcile(latest)
      if(latest.refunded){result='revoked';return false}
      if(fresh.state==='expired'||until*1000<=Date.now()){result='expired';return false}
      assert(latest.released && latest.receipt && fresh.state==='ready' && latest.email===email)
      return until*1000
    })
    return result
  }
  async function sync(id){
    const entry=entries.get(id)
    assert(entry)
    const response=await call(id,'snapshot')
    if(response.status===409){
      assert(!book.list().some(row=>row.id===id))
      return 'waiting'
    }
    assert(response.status===200)
    const remote=await response.json()
    assert(remote.id===id)
    const state=book.reconcile(remote)
    if(remote.refunded||state.state==='expired'){
      mailbox?.cancel(id)
      return remote.refunded?'revoked':'expired'
    }
    if(remote.needsSigning){
      assert(!remote.receipt)
      if(!attempts.has(id)){
        // Do not retry an ambiguous payment API response unattended.
        attempts.set(id,'unknown')
        await sign(entry.label)
        attempts.set(id,'created')
      }else assert(attempts.get(id)==='created')
      return 'pending'
    }
    if(remote.released){
      assert(remote.receipt && state.state==='ready')
      return published(remote,state,entry)
    }
    if(state.state!=='ready')return state.state
    assert(remote.receipt && book.get(id).approved===1)
    const gift=state.delivery.gifts[0]
    const asset=book.download(gift.path.split('/')[2])
    assert(asset&&!asset.sample && asset.item.name===remote.name && asset.item.moment===remote.moment)
    const selection=remote.name+'-'+remote.moment
    for(const [file,bytes] of [['video.mp4',asset.video],['certificate.pdf',asset.pdf]]){
      const headers={'X-File':file}
      if(file==='certificate.pdf')Object.assign(headers,{'X-Selection':selection,'X-Letter-SHA256':digest(bytes)})
      assert((await call(id,'file',bytes,headers)).status===204)
    }
    const approved=await call(id,'approve',null,{'X-Ticket-Hash':digest(entry.ticket)})
    assert(approved.status===200)
    return published(remote,state,entry,approved)
  }
  async function refresh(id){
    if(!entries.has(id))return false
    if(!locks.has(id)){
      locks.set(id,sync(id).then(value=>{results.set(id,value);return value!=='waiting'})
        .catch(()=>{results.set(id,'error');return false}).finally(()=>locks.delete(id)))
    }
    return locks.get(id)
  }
  async function valid(code){
    for(const id of entries.keys()){
      if(results.get(id)!=='published')continue
      if(book.status(id).delivery?.gifts[0].path==='/gift/'+code+'/')
        return await refresh(id)&&results.get(id)==='published'
    }
    return false
  }
  const count=s=>[...results.values()].filter(x=>x===s).length
  async function pull(){
    await Promise.all([...entries.keys()].map(refresh))
    lastSync=Date.now()
  }
  return {refresh,valid,pull,report:()=>({lastSync,...(mailbox?{mail:mailbox.report()}:{}),errors:count('error'),waiting:count('waiting'),published:count('published')}),
    async tick(){
      mailbox?.prune()
      await pull()
      await book.drain()
      for(const id of entries.keys())if(['queued','working','retry'].includes(results.get(id)))await refresh(id)
    }}
}
