import {entries,validVisit} from './attribution.mjs'

// Per-tab observations only. Never accept arbitrary text, URLs, order keys or payment outcomes.
export const actions=new Set(['call_started','call_answered','call_completed','certificate_created',
  'certificate_downloaded','gift_cta_clicked','name_preview_played','order_inquiry_started',
  'name_selected','story_selected','plan_selected','trial_started','review_clicked','checkout_clicked',
  'sample_started','sample_completed','sample_gift_clicked','letter_opened'])
const allowed=new Set(['tab','step','page','entry','source','lang','seconds','events','rev'])
const number=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max
const good=v=>v&&typeof v==='object'&&Object.keys(v).every(k=>allowed.has(k))&&
  typeof v.tab==='string'&&/^[a-f0-9]{32}$/.test(v.tab)&&number(v.step,1,100)&&
  number(v.rev,1,10000)&&validVisit(v)&&entries.includes(v.page)&&
  ['en','de','es','ja'].includes(v.lang)&&number(v.seconds,0,14400)&&
  Array.isArray(v.events)&&v.events.length<=24&&v.events.every((a,i,list)=>
    Array.isArray(a)&&a.length===2&&actions.has(a[0])&&number(a[1],i?list[i-1][1]:0,v.seconds))

const lifetime=7*86400
const prepared=new WeakMap()
async function ensure(db){
  const at=Date.now()
  if(at-(prepared.get(db)||0)<3600000)return
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS wp_journey (
      scope TEXT NOT NULL, sid TEXT NOT NULL, step INTEGER NOT NULL, page TEXT NOT NULL,
      entry TEXT NOT NULL, source TEXT NOT NULL, lang TEXT NOT NULL, country TEXT NOT NULL,
      started INTEGER NOT NULL, updated INTEGER NOT NULL, seconds INTEGER NOT NULL,
      events TEXT NOT NULL, rev INTEGER NOT NULL, PRIMARY KEY(scope,sid,step)) WITHOUT ROWID`),
    db.prepare('CREATE INDEX IF NOT EXISTS wp_journey_recent ON wp_journey(scope,updated DESC)'),
    db.prepare('DELETE FROM wp_journey WHERE updated < unixepoch()-?').bind(lifetime)
  ])
  prepared.set(db,at)
}

// Apply the same exclusions to both analytics feeds. Never use this for orders or access control.
export function skipMeasurement(request){
  const h=request.headers
  if(h.get('Sec-GPC')==='1'||h.get('DNT')==='1'||request.cf?.botManagement?.verifiedBot)return true
  // CUBOT is a phone manufacturer. A browser's Technology Preview build is not a link previewer.
  const ua=(h.get('User-Agent')||'').replace(/\bCUBOT\b/gi,'')
  return /bot\b|crawler|spider|headlesschrome|lighthouse|prerender|slurp|facebookexternalhit|(?:link|url|social|skypeuri)[- _]?preview|\b(?:Google-InspectionTool|GoogleOther|AhrefsSiteAudit|ChatGPT-User|Claude-User|Perplexity-User|Meta-ExternalAgent|Meta-ExternalFetcher|Bytespider|Google-Read-Aloud)\b/i.test(ua)
}

export async function observe(request,db){
  const reply=status=>new Response(null,{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}})
  if(request.method!=='POST')return reply(405)
  const url=new URL(request.url),h=request.headers
  if(h.get('Origin')!==url.origin||url.search||(h.has('Sec-Fetch-Site')&&h.get('Sec-Fetch-Site')!=='same-origin'))return reply(403)
  if(h.get('Content-Type')!=='application/json')return reply(415)
  if(!(Number(h.get('Content-Length')||Infinity)<=1400))return reply(413)
  if(skipMeasurement(request))return reply(204)
  let v
  try{v=await request.json()}catch{return reply(400)}
  if(!good(v))return reply(400)
  const scope=url.hostname==='trywonderpost.com'?'production':'preview'
  const country=/^[A-Z]{2}$/.test(request.cf?.country||'')?request.cf.country:'XX'
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(scope+'|'+v.tab))
  const sid=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('')
  try{
    await ensure(db)
    // A full snapshot survives reordering, retry and a missed initial beacon.
    await db.prepare(`INSERT INTO wp_journey
      (scope,sid,step,page,entry,source,lang,country,started,updated,seconds,events,rev)
      VALUES (?,?,?,?,?,?,?,?,unixepoch(),unixepoch(),?,?,?)
      ON CONFLICT(scope,sid,step) DO UPDATE SET updated=unixepoch(),seconds=excluded.seconds,
        events=excluded.events,rev=excluded.rev
      WHERE excluded.rev>wp_journey.rev AND excluded.seconds>=wp_journey.seconds
        AND excluded.page=wp_journey.page AND excluded.source=wp_journey.source
        AND excluded.entry=wp_journey.entry AND excluded.lang=wp_journey.lang`)
      .bind(scope,sid,v.step,v.page,v.entry,v.source,v.lang,country,v.seconds,JSON.stringify(v.events),v.rev).run()
    return reply(204)
  }catch{return reply(503)}
}

// Called only by the reader-authenticated report endpoint. Preview data never appears here.
export async function listVisits(db){
  await ensure(db)
  const limit=200
  const {results}=await db.prepare(`WITH recent AS (
    SELECT sid,MAX(updated) AS last FROM wp_journey
    WHERE scope='production' AND updated>=unixepoch()-?
    GROUP BY sid ORDER BY last DESC,sid LIMIT ?
  ) SELECT substr(j.sid,1,12) AS id,j.step,j.page,j.entry,j.source,j.lang,j.country,
      j.started,j.updated,j.seconds,j.events FROM recent r JOIN wp_journey j ON j.sid=r.sid
      WHERE j.scope='production' AND j.updated>=unixepoch()-?
      ORDER BY r.last DESC,r.sid,j.step`).bind(lifetime,limit+1,lifetime).all()
  const visits=new Map()
  for(const r of results){
    if(!visits.has(r.id))visits.set(r.id,{id:r.id,entry:r.entry,source:r.source,country:r.country,
      started:r.started,updated:r.updated,seconds:0,pages:[]})
    const v=visits.get(r.id)
    v.updated=Math.max(v.updated,r.updated)
    v.started=Math.min(v.started,r.started)
    v.seconds+=r.seconds
    v.pages.push({step:r.step,page:r.page,lang:r.lang,started:r.started,seconds:r.seconds,events:JSON.parse(r.events)})
  }
  return {asOf:new Date().toISOString(),more:visits.size>limit,visits:[...visits.values()].slice(0,limit)}
}
