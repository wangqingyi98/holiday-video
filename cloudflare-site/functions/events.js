import {listVisits,skipMeasurement} from '../journeys.mjs'
import {entries,validVisit,orderMetrics} from '../attribution.mjs'
const events = new Set([...entries.map(k=>'view_'+k),'certificate_created','certificate_downloaded','call_answered','call_completed','gift_cta_clicked','name_preview_played','order_inquiry_started'])
export async function onRequest({request,env}) {
  const url = new URL(request.url)
  const reply = status => new Response(null,{status,headers:{'Cache-Control':'no-store'}})
  if(request.method==='GET') return readTotals(request,env)
  if(request.method!=='POST') return reply(405)
  if(request.headers.get('Origin')!==url.origin || url.search) return reply(403)
  if(!(Number(request.headers.get('Content-Length') || Infinity)<=90)) return reply(413)
  if(skipMeasurement(request)) return reply(204)
  const fields=(await request.text()).split('|')
  const [event,entry,source]=fields
  if(fields.length!==3 || !events.has(event) || !validVisit({entry,source})) return reply(400)
  const scope=url.hostname==='trywonderpost.com'?'production':'preview'
  await env.FUNNEL.prepare(
    "INSERT INTO funnel VALUES(date('now'),?,?,?,?,1) ON CONFLICT(day,scope,entry,source,event) DO UPDATE SET hits=hits+1"
  ).bind(scope,entry,source,event).run()
  return reply(204)
}

// Digest of a 256-bit read-only credential stored only in the private desk runtime.
const readerHash='07e93b8125aa49a71cf650b61f4c9a64fb770e07a86fbe3427f199f00c17a73f'
async function readTotals(request,env){
  const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex'}
  const value=request.headers.get('Authorization')||''
  const deny=()=>new Response(null,{status:403,headers})
  if(!/^Bearer [a-f0-9]{64}$/.test(value))return deny()
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value.slice(7)))
  if(Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')!==readerHash)return deny()
  if(new URL(request.url).search==='?report=visits'){
    try{return Response.json(await listVisits(env.FUNNEL),{headers})}
    catch{return new Response(null,{status:503,headers})}
  }
  const {results}=await env.FUNNEL.prepare(
    "SELECT day,entry,source,event,hits FROM funnel WHERE scope='production' AND day BETWEEN date('now','-29 days') AND date('now') ORDER BY day DESC"
  ).all()
  let ordersAvailable=true
  try{results.push(...await orderMetrics(env.FUNNEL))}catch{ordersAvailable=false}
  return Response.json({ordersAvailable,asOf:new Date().toISOString(),rows:results},{headers})
}
