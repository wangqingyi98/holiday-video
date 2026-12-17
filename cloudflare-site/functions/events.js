const events = new Set(['certificate_created','certificate_downloaded','call_answered','call_completed','gift_cta_clicked','name_preview_played','order_inquiry_started'])
export async function onRequest({request,env}) {
  const url = new URL(request.url)
  const reply = status => new Response(null,{status,headers:{'Cache-Control':'no-store'}})
  if(request.method!=='POST') return reply(405)
  if(request.headers.get('Origin')!==url.origin || url.search) return reply(403)
  if(!(Number(request.headers.get('Content-Length') || Infinity)<=90)) return reply(413)
  const fields=(await request.text()).split('|')
  const [event,entry,source]=fields
  if(fields.length!==3 || !events.has(event) || !['call','certificate','home'].includes(entry) ||
    !['pinterest','search','social','other','direct'].includes(source)) return reply(400)
  const scope=url.hostname==='trywonderpost.com'?'production':'preview'
  await env.FUNNEL.prepare(
    "INSERT INTO funnel VALUES(date('now'),?,?,?,?,1) ON CONFLICT(day,scope,entry,source,event) DO UPDATE SET hits=hits+1"
  ).bind(scope,entry,source,event).run()
  return reply(204)
}
